// "TradeFlow CRM" (Base44) → CRM, Catálogo, QUERO (pedidos) e KubuKa (stock, entregas).
// Só a conta real (Olive Oil). Registos marcados is_teste ficam guardados em origem_externa e não entram.
// Nada é inventado:
//   · stock: o saldo de abertura é o "stock disponível" que o Base44 mostrava; o histórico de saídas
//     anterior fica guardado (não volta a baixar, senão contava duas vezes);
//   · clientes sem telefone/NIF entram pelo código (OLV-…), que é único; telefone repetido → reutiliza.
import { chaveBusca } from '../../src/nucleo/texto.ts';
import { procurarCliente } from '../../src/modulos/crm/regras.js';
import { proximoNumero } from '../../src/modulos/kubuka/regras.js';
import { isoBase44, numeroOuNulo, textoOuNulo } from './registos.js';

export const CONTA_OLIVE = '6ad64233a67e7e1e04089ca8';
const TIPOS_CLIENTE = ['CONSUMIDOR', 'PDV', 'LOJA', 'SALAO_BELEZA', 'CANTINA', 'SUPERMERCADO', 'GROSSISTA', 'DISTRIBUIDOR', 'REVENDEDOR', 'HORECA', 'OUTRO'];
const STATUS_CLIENTE = ['ATIVO', 'PROSPECT', 'EM_NEGOCIACAO', 'INATIVO', 'BLOQUEADO'];
/** Caminho de estados do pedido no TradeFlow até ao estado do Base44 (os triggers só aceitam passos válidos). */
const CAMINHO = { FATURADO: ['CONFIRMADO', 'EM_ENTREGA', 'ENTREGUE'], ENTREGUE: ['CONFIRMADO', 'EM_ENTREGA', 'ENTREGUE'], ENVIADO: ['CONFIRMADO', 'EM_ENTREGA'], APROVADO: ['CONFIRMADO'], CANCELADO: ['CANCELADO'], RASCUNHO: [] };
const real = (r) => r && !r.is_teste;

export function importarCrm({ store, gravar, dados, agora = new Date().toISOString() }) {
  const ehOlive = (r) => real(r) && r.conta_contratante_id === CONTA_OLIVE;
  const naoImportar = (entidade, lista, filtro, motivo) => {
    for (const r of lista.filter((x) => !filtro(x))) if (!gravar.anterior(entidade, r.id)) gravar.origem(entidade, r.id, { situacao: 'NAO_IMPORTADO', motivo, dados: r });
  };

  // ---- Empresa (a conta contratante real)
  let empresa = store.obter('empresas', CONTA_OLIVE);
  if (!empresa && !gravar.anterior('ContaContratante', CONTA_OLIVE)) {
    empresa = gravar.inserir('empresas', {
      id: CONTA_OLIVE, nome: 'Olive Oil', nome_curto: 'Olive Oil', estado: 'ATIVA', modo_gestao: 'GESTAO_WFCR', provincia: 'Luanda',
      observacoes: 'Conta real vinda do TradeFlow CRM (Olive Oil · ALTIVIA BRAND LDA). Custos e margens internos ocultos ao cliente.',
    }, { entidade: 'ContaContratante', origemId: CONTA_OLIVE, dados: { id: CONTA_OLIVE, nome: 'Olive Oil' }, criadoEm: isoBase44('2026-10-19T16:15:47.913000') });
  }
  const E = CONTA_OLIVE;

  // ---- Produtos (catálogo único; SKU único por empresa)
  const marcas = new Map(store.todos('marcas').filter((m) => m.empresa_id === E).map((m) => [chaveBusca(m.nome), m]));
  const produtoDe = new Map();
  naoImportar('CRM.Produto', dados.Produto, ehOlive, 'Produto de teste ou de outra conta.');
  for (const p of dados.Produto.filter(ehOlive)) {
    const antes = gravar.anterior('CRM.Produto', p.id);
    if (antes) { produtoDe.set(p.id, antes.registro_id); continue; }
    const mesmo = store.todos('produtos').find((x) => x.empresa_id === E && ((x.sku && x.sku === String(p.sku)) || chaveBusca(x.nome) === chaveBusca(p.nome)));
    if (mesmo) { gravar.origem('CRM.Produto', p.id, { recurso: 'produtos', registroId: mesmo.id, situacao: 'REUTILIZADO', motivo: 'Mesmo SKU ou nome.', dados: p }); produtoDe.set(p.id, mesmo.id); continue; }
    let marca = marcas.get(chaveBusca(p.marca));
    if (!marca && textoOuNulo(p.marca)) {
      marca = gravar.inserir('marcas', { empresa_id: E, nome: p.marca.trim(), ativo: true }, { entidade: 'CRM.Produto.marca', origemId: `${E}|${chaveBusca(p.marca)}`, dados: { marca: p.marca } });
      marcas.set(chaveBusca(p.marca), marca);
    }
    const r = gravar.inserir('produtos', {
      id: p.id, empresa_id: E, nome: p.nome.trim(), sku: textoOuNulo(String(p.sku ?? '')), ean: /^\d{8,14}$/.test(String(p.ean ?? '')) ? p.ean : null,
      marca_id: marca?.id ?? null, status: p.ativo === false ? 'INATIVO' : 'ATIVO', preco_kz: numeroOuNulo(p.preco_sugerido), categoria: textoOuNulo(p.categoria),
      unidade_venda: 'UN', unidades_por_embalagem: numeroOuNulo(p.unidades_caixa) ? Math.round(p.unidades_caixa) : null,
      embalagem: numeroOuNulo(p.unidades_caixa) ? `cx ${Math.round(p.unidades_caixa)} un` : null, tipo: 'PROPRIO', curva: 'NAO_CLASSIFICADO',
      descricao: [textoOuNulo(p.observacoes), textoOuNulo(p.fonte_produto)].filter(Boolean).join('\n') || null,
    }, { entidade: 'CRM.Produto', origemId: p.id, dados: p, criadoEm: isoBase44(p.created_date) });
    produtoDe.set(p.id, r.id);
  }

  // ---- Armazém principal e saldo de abertura (o "stock disponível" que o Base44 mostrava)
  let armazem = store.todos('kubuka_locais_stock').find((l) => l.empresa_id === E && l.principal);
  if (!armazem) {
    armazem = gravar.inserir('kubuka_locais_stock', { empresa_id: E, nome: 'Armazém Olive Oil', tipo: 'ARMAZEM', principal: true }, { entidade: 'CRM.Armazem', origemId: E, dados: { local_tipo: 'ARMAZEM' } });
  }
  for (const p of dados.Produto.filter(ehOlive)) {
    const origemId = `abertura:${p.id}`;
    if (gravar.anterior('CRM.SaldoAbertura', origemId) || numeroOuNulo(p.stock_disponivel_un) === null || !produtoDe.get(p.id)) continue;
    if (p.stock_disponivel_un <= 0) { gravar.origem('CRM.SaldoAbertura', origemId, { situacao: 'NAO_IMPORTADO', motivo: 'Stock disponível zero: abra com uma contagem física.', dados: p }); continue; }
    gravar.inserir('kubuka_movimentos_stock', {
      empresa_id: E, produto_id: produtoDe.get(p.id), local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: p.stock_disponivel_un,
      origem_modulo: 'IMPORTACAO', origem_tipo: 'base44_produto', origem_id: p.id, em: agora,
      motivo: `Saldo vindo do TradeFlow CRM (stock disponível em ${agora.slice(0, 10)}; inicial ${p.stock_inicial_un ?? '?'}, vendido ${p.vendido_un ?? '?'}). Confirme com contagem física.`,
    }, { entidade: 'CRM.SaldoAbertura', origemId, dados: { produto_id: p.id, stock_inicial_un: p.stock_inicial_un, vendido_un: p.vendido_un, stock_disponivel_un: p.stock_disponivel_un, saldo_abertura_un: p.saldo_abertura_un } });
  }
  for (const m of dados.MovimentoEstoque) {
    if (gravar.anterior('CRM.MovimentoEstoque', m.id)) continue;
    gravar.origem('CRM.MovimentoEstoque', m.id, { situacao: 'NAO_IMPORTADO', motivo: real(m) ? 'Histórico anterior à abertura de saldo (já refletido no saldo de abertura).' : 'Movimento de teste.', dados: m });
  }

  // ---- Clientes (um por telefone/NIF/código)
  const clienteDe = new Map();
  naoImportar('CRM.Cliente', dados.Cliente, ehOlive, 'Cliente de teste ou de outra conta.');
  for (const c of dados.Cliente.filter(ehOlive).sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)))) {
    const antes = gravar.anterior('CRM.Cliente', c.id);
    if (antes) { clienteDe.set(c.id, antes.registro_id); continue; }
    const daEmpresa = store.todos('crm_clientes').filter((x) => x.empresa_id === E);
    const { cliente } = procurarCliente(daEmpresa, c);
    const mesmoCodigo = daEmpresa.find((x) => x.codigo && x.codigo.toUpperCase() === String(c.codigo ?? '').toUpperCase());
    if (cliente || mesmoCodigo) {
      const r = cliente ?? mesmoCodigo;
      gravar.origem('CRM.Cliente', c.id, { recurso: 'crm_clientes', registroId: r.id, situacao: 'REUTILIZADO', motivo: 'Mesmo telefone, NIF ou código.', dados: c });
      clienteDe.set(c.id, r.id);
      continue;
    }
    const lat = numeroOuNulo(c.latitude);
    const lng = numeroOuNulo(c.longitude);
    const r = gravar.inserir('crm_clientes', {
      id: c.id, empresa_id: E, codigo: textoOuNulo(c.codigo), nome: c.nome.trim(), tipo: TIPOS_CLIENTE.includes(c.tipo) ? c.tipo : 'OUTRO',
      nif: textoOuNulo(c.nif), telefone: textoOuNulo(c.telefone), whatsapp: textoOuNulo(c.whatsapp), instagram: textoOuNulo(c.instagram), email: textoOuNulo(c.email)?.toLowerCase() ?? null,
      endereco: textoOuNulo(c.endereco), bairro: textoOuNulo(c.bairro), municipio: textoOuNulo(c.municipio), provincia: textoOuNulo(c.provincia) ?? textoOuNulo(c.cidade),
      endereco_referencia: textoOuNulo(c.endereco_referencia), latitude: lat !== null && lng !== null ? lat : null, longitude: lat !== null && lng !== null ? lng : null,
      status: STATUS_CLIENTE.includes(c.status) ? c.status : 'PROSPECT', origem: 'IMPORTACAO',
      observacoes: [textoOuNulo(c.observacoes), textoOuNulo(c.proxima_acao) && `Próxima ação: ${c.proxima_acao}`, textoOuNulo(c.responsavel) && `Responsável: ${c.responsavel}`].filter(Boolean).join('\n') || null,
    }, { entidade: 'CRM.Cliente', origemId: c.id, dados: c, criadoEm: isoBase44(c.created_date) });
    clienteDe.set(c.id, r.id);
  }

  // ---- Oportunidades (as reais; o cliente tem de ter vindo)
  for (const o of dados.OportunidadeCRM) {
    if (gravar.anterior('CRM.Oportunidade', o.id)) continue;
    const cliente = clienteDe.get(o.cliente_id);
    if (!real(o) || !cliente) { gravar.origem('CRM.Oportunidade', o.id, { situacao: 'NAO_IMPORTADO', motivo: cliente ? 'Teste.' : 'Cliente não importado.', dados: o }); continue; }
    gravar.inserir('crm_oportunidades', {
      id: o.id, empresa_id: E, cliente_id: cliente, titulo: o.titulo, etapa: o.etapa, valor_estimado_kz: numeroOuNulo(o.valor_estimado) || null,
      proxima_acao: textoOuNulo(o.proxima_acao), proxima_data: textoOuNulo(o.proxima_data), origem: 'TradeFlow CRM',
    }, { entidade: 'CRM.Oportunidade', origemId: o.id, dados: o, criadoEm: isoBase44(o.created_date) });
  }

  // ---- Pedidos e linhas (histórico: não voltam a baixar stock) + histórico do cliente
  const itensDe = new Map();
  for (const i of dados.ItemPedido) itensDe.set(i.pedido_id, [...(itensDe.get(i.pedido_id) ?? []), i]);
  const itemDe = new Map();
  naoImportar('CRM.Pedido', dados.Pedido, ehOlive, 'Pedido de teste ou de outra conta.');
  for (const p of dados.Pedido.filter(ehOlive).sort((a, b) => String(a.data).localeCompare(String(b.data)))) {
    const antes = gravar.anterior('CRM.Pedido', p.id);
    if (antes) { for (const i of itensDe.get(p.id) ?? []) itemDe.set(i.id, gravar.anterior('CRM.ItemPedido', i.id)?.registro_id); continue; }
    const cliente = clienteDe.get(p.cliente_id);
    const linhas = (itensDe.get(p.id) ?? []).filter((i) => produtoDe.get(i.produto_id));
    if (!cliente || !linhas.length || !(p.status in CAMINHO)) {
      gravar.origem('CRM.Pedido', p.id, { situacao: 'NAO_IMPORTADO', motivo: !cliente ? 'Cliente não importado.' : !linhas.length ? 'Sem produtos do catálogo.' : `Estado desconhecido: ${p.status}.`, dados: p });
      continue;
    }
    const numero = proximoNumero('Q', store.todos('quero_pedidos').filter((x) => x.empresa_id === E).map((x) => x.numero), new Date(p.data).getUTCFullYear());
    const pedido = gravar.inserir('quero_pedidos', {
      id: p.id, empresa_id: E, numero, numero_origem: p.numero, cliente_id: cliente, canal: 'VENDEDOR', status: 'RASCUNHO',
      modalidade_pagamento: p.modalidade_pagamento === 'CREDITO' ? 'CREDITO' : 'A_VISTA', observacoes: textoOuNulo(p.observacoes), request_id: p.request_id || `base44:${p.id}`,
    }, { entidade: 'CRM.Pedido', origemId: p.id, dados: p, criadoEm: isoBase44(p.data) });
    for (const i of linhas) {
      const produto = store.obter('produtos', produtoDe.get(i.produto_id));
      const preco = numeroOuNulo(i.preco_unitario);
      const it = gravar.inserir('quero_pedido_itens', {
        empresa_id: E, pedido_id: pedido.id, produto_id: produto.id, quantidade: numeroOuNulo(i.quantidade), preco_unitario_kz: preco,
        preco_origem: preco === null ? null : preco === produto.preco_kz ? 'TABELA' : 'NEGOCIADO', desconto_kz: numeroOuNulo(i.desconto) || null,
      }, { entidade: 'CRM.ItemPedido', origemId: i.id, dados: i, criadoEm: isoBase44(p.data) });
      itemDe.set(i.id, it.id);
    }
    // Estado final pelo caminho válido (os triggers da base conferem cada passo).
    let atual = pedido;
    for (const status of CAMINHO[p.status]) {
      const extra = status === 'CONFIRMADO' ? { confirmado_em: isoBase44(p.aprovado_em ?? p.data) } : status === 'CANCELADO' ? { cancelado_em: isoBase44(p.updated_date), motivo_cancelamento: textoOuNulo(String(p.observacoes ?? '').replace(/^\s*\[Cancelamento\]\s*/m, '')) ?? 'Cancelado no TradeFlow CRM.' } : {};
      atual = store.substituir('quero_pedidos', { ...atual, status, ...extra, versao: atual.versao + 1, atualizado_em: agora });
      store.inserir('historico_registros', { recurso: 'quero_pedidos', registro_id: atual.id, versao: atual.versao, dados: atual, em: agora, usuario_id: null });
    }
    if (p.status !== 'CANCELADO') {
      const total = numeroOuNulo(p.valor_total);
      gravar.inserir('crm_interacoes', {
        empresa_id: E, cliente_id: cliente, tipo: 'PEDIDO', origem_modulo: 'CRM', referencia_recurso: 'quero_pedidos', referencia_id: pedido.id,
        resumo: `Pedido ${p.numero} (vendedor, TradeFlow CRM)`, valor_kz: total, em: isoBase44(p.data), usuario_id: null,
      }, { entidade: 'CRM.Pedido.historico', origemId: p.id, dados: { pedido: p.id }, criadoEm: isoBase44(p.data) });
    }
  }

  // ---- Entregas (histórico; o stock já está no saldo de abertura)
  naoImportar('CRM.Entrega', dados.Entrega, ehOlive, 'Entrega de teste ou de outra conta.');
  for (const e of dados.Entrega.filter(ehOlive)) {
    if (gravar.anterior('CRM.Entrega', e.id)) continue;
    const pedido = store.obter('quero_pedidos', e.pedido_id);
    if (!pedido || e.status !== 'ENTREGUE') { gravar.origem('CRM.Entrega', e.id, { situacao: 'NAO_IMPORTADO', motivo: pedido ? `Estado ${e.status} sem equivalente direto.` : 'Pedido não importado.', dados: e }); continue; }
    const lat = numeroOuNulo(e.latitude);
    const lng = numeroOuNulo(e.longitude);
    const entrega = gravar.inserir('kubuka_entregas', {
      id: e.id, empresa_id: E, numero: e.numero, pedido_id: pedido.id, cliente_id: pedido.cliente_id, local_saida_id: armazem.id, status: 'ENTREGUE',
      data_prevista: textoOuNulo(e.data_prevista), saida_em: e.saida_at ? isoBase44(e.saida_at) : null, entregue_em: isoBase44(e.entrega_at ?? e.updated_date),
      recebedor: textoOuNulo(e.recebedor), latitude: lat !== null && lng !== null ? lat : null, longitude: lat !== null && lng !== null ? lng : null,
      motivo: textoOuNulo(e.motivo_parcial),
    }, { entidade: 'CRM.Entrega', origemId: e.id, dados: e, criadoEm: isoBase44(e.created_date) });
    const ler = (j) => { try { return JSON.parse(j || '[]'); } catch { return []; } };
    const entregues = ler(e.itens_entregues_json);
    const devolvidos = ler(e.itens_devolvidos_json);
    for (const i of store.todos('quero_pedido_itens').filter((x) => x.pedido_id === pedido.id)) {
      const origemProduto = [...produtoDe.entries()].find(([, v]) => v === i.produto_id)?.[0];
      const qtd = (lista) => lista.filter((x) => x.produto_id === origemProduto).reduce((s, x) => s + Number(x.quantidade || 0), 0);
      const entregue = entregues.length ? Math.min(qtd(entregues), i.quantidade) : i.quantidade;
      const recusada = Math.min(qtd(devolvidos), i.quantidade - entregue);
      gravar.inserir('kubuka_entrega_itens', {
        empresa_id: E, entrega_id: entrega.id, pedido_item_id: i.id, quantidade_prevista: i.quantidade, quantidade_entregue: entregue, quantidade_recusada: recusada || null,
      }, { entidade: 'CRM.Entrega.item', origemId: `${e.id}:${i.id}`, dados: { entrega: e.id, item: i.id }, criadoEm: isoBase44(e.created_date) });
    }
    gravar.inserir('crm_interacoes', {
      empresa_id: E, cliente_id: pedido.cliente_id, tipo: 'ENTREGA', origem_modulo: 'KUBUKA', referencia_recurso: 'kubuka_entregas', referencia_id: entrega.id,
      resumo: `Entrega ${e.numero}`, valor_kz: numeroOuNulo(e.valor_entregue), em: entrega.entregue_em, usuario_id: null,
    }, { entidade: 'CRM.Entrega.historico', origemId: e.id, dados: { entrega: e.id }, criadoEm: entrega.entregue_em });
  }
}
