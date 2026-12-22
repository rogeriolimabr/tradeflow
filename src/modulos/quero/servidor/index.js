// Parte de servidor do QUERO: o fluxo do pedido sem duplicar nada (ver docs/QUERO-FLUXO-PEDIDO.md).
//
//   0 idempotência (request_id)      → o mesmo envio devolve o mesmo pedido
//   1 CRM: cliente por telefone/NIF   → reutiliza; só cria se não existir; conflito → pára
//   2 Catálogo: produto por SKU/EAN   → reutiliza; produto desconhecido → RECUSA o pedido
//   3 pedido + linhas (quantidade/preço só dos dados recebidos; preço de tabela só se o catálogo o tiver)
//   4 confirmar → 5 baixa de stock (KubuKa) → 6 entrega → 7 histórico do cliente (CRM)
//   8 TradeFlow Principal lê a vista tf_vendas_quero (nada copiado) → 9 auditoria + versões (mesmo request_id)
// Tudo numa única transação: se um passo falha, nada fica gravado.
import crypto from 'node:crypto';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { exigirAcao } from '../../organizacao/regras.ts';
import { proximoNumero as numeroSeguinte } from '../../kubuka/regras.js';
import { ErroAnulacao, preverAnulacao, validarExecucaoAnulacao } from '../anulacao.ts';
import { ErroReconciliacao, classificarVenda, lerModoReconciliacao, podeReconciliar, validarExecucaoReconciliacao } from '../reconciliacao.ts';
import { ErroLote, classificarCandidato, temReservaAtiva, lerModo, podeCancelarEmLote, validarExecucaoLote } from '../cancelamento-lote.ts';
import { ErroNegociacao, marcarVistas } from '../negociacao.ts';
import { PERFIS_RECEBEDOR_DEVOLUCAO } from '../devolucao-cliente.ts';
import { apuramentoDeMetas } from '../metas-servidor.ts';
import { ErroMeta } from '../metas-comerciais.ts';
import { saldoEventos, mesLuanda } from '../recursos/vendas.ts';
import { ESTADOS_CREDITO_ABERTO, emAbertoPedido, excedeLimiteCredito, faltasDeStock, faltasParaConfirmar, motivoSemCredito, podeDecidirPedido, totalPedido, vencimentoPedido } from '../regras.js';

const OPERACAO = 'quero.pedido.criar';
const MAX_LINHAS = 200;

export function criarServidorQuero(nucleo) {
  const { store, registros } = nucleo; // nucleo.crm e nucleo.kubuka ficam disponíveis depois do arranque
  const itensDo = (pedidoId) => store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedidoId && !i.arquivado);

  const pagamentosDo = (pedidoId) => (store.todos('quero_pagamentos') ?? []).filter((x) => x.pedido_id === pedidoId && !x.arquivado);

  function proximoNumero(usuario, empresaId) {
    return numeroSeguinte('Q', store.todos('quero_pedidos').filter((p) => p.empresa_id === empresaId).map((p) => p.numero));
  }

  function confirmar(usuario, pedidoId, { requestId = null } = {}) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      if (!['RASCUNHO', 'APROVADO'].includes(pedido.status)) throw new ErroHttp(409, 'Só um rascunho ou um pedido aprovado pode ser confirmado.');
      const itens = itensDo(pedido.id);
      const faltas = faltasParaConfirmar(itens);
      if (faltas.length) throw new ErroHttp(422, `Não é possível confirmar: ${faltas.join(' ')}`);
      if (pedido.modalidade_pagamento === 'CREDITO') {
        const condicao = store.todos('crm_condicoes_pagamento').find((c) => c.cliente_id === pedido.cliente_id && c.ativo && !c.arquivado);
        const motivo = motivoSemCredito(condicao);
        if (motivo) throw new ErroHttp(409, motivo);
        const exposto = store.todos('quero_pedidos')
          .filter((p) => p.id !== pedido.id && p.cliente_id === pedido.cliente_id && p.modalidade_pagamento === 'CREDITO' && ESTADOS_CREDITO_ABERTO.includes(p.status) && !p.arquivado)
          .reduce((a, p) => a + emAbertoPedido(totalPedido(itensDo(p.id)), pagamentosDo(p.id)), 0);
        if (excedeLimiteCredito(condicao.limite_credito, exposto, totalPedido(itens))) throw new ErroHttp(409, `Limite de crédito excedido (limite ${condicao.limite_credito} Kz, em aberto ${exposto} Kz).`);
      }
      const rid = requestId ?? pedido.request_id;
      if (pedido.status === 'APROVADO') nucleo.kubuka.libertarReservaPedido(usuario, pedido); // a baixa da entrega substitui a reserva
      const confirmado = registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, requestId: rid, definir: { status: 'CONFIRMADO', confirmado_em: new Date().toISOString() } });
      const entrega = nucleo.kubuka.planearEntrega(usuario, confirmado, { requestId: rid });
      nucleo.crm.registrarInteracao(usuario, {
        empresaId: pedido.empresa_id, clienteId: pedido.cliente_id, tipo: 'PEDIDO', origem: 'QUERO', recurso: 'quero_pedidos', referenciaId: pedido.id,
        resumo: `Pedido ${pedido.numero} (${itens.length} produto${itens.length === 1 ? '' : 's'})`, valorKz: totalPedido(itens),
      }, { requestId: rid });
      return { ...registros.obter(usuario, 'quero_pedidos', pedido.id), _entrega: { id: entrega.id, numero: entrega.numero } };
    });
  }

  /** Verificações comuns a submeter e aprovar: produtos completos e, a crédito, condição e limite. */
  function verificarPedido(pedido) {
    const itens = itensDo(pedido.id);
    const faltas = faltasParaConfirmar(itens);
    if (faltas.length) throw new ErroHttp(422, faltas.join(' '));
    if (pedido.modalidade_pagamento === 'CREDITO') {
      const condicao = store.todos('crm_condicoes_pagamento').find((c) => c.cliente_id === pedido.cliente_id && c.ativo && !c.arquivado);
      const motivo = motivoSemCredito(condicao);
      if (motivo) throw new ErroHttp(409, motivo);
      const exposto = store.todos('quero_pedidos')
        .filter((p) => p.id !== pedido.id && p.cliente_id === pedido.cliente_id && p.modalidade_pagamento === 'CREDITO' && ESTADOS_CREDITO_ABERTO.includes(p.status) && !p.arquivado)
        .reduce((a, p) => a + emAbertoPedido(totalPedido(itensDo(p.id)), pagamentosDo(p.id)), 0);
      if (excedeLimiteCredito(condicao.limite_credito, exposto, totalPedido(itens))) throw new ErroHttp(409, `Limite de crédito excedido (limite ${condicao.limite_credito} Kz, em aberto ${exposto} Kz).`);
    }
  }

  /** Aprovar reserva stock: o pedido tem de caber no disponível (físico − reservado no livro) do armazém principal. Saldo desconhecido não bloqueia. */
  function verificarStockDisponivel(pedido) {
    const local = nucleo.kubuka.localPrincipal(pedido.empresa_id);
    const necessario = itensDo(pedido.id).reduce((m, i) => m.set(i.produto_id, (m.get(i.produto_id) ?? 0) + Number(i.quantidade)), new Map());
    const disponiveis = new Map(store.db.prepare('SELECT produto_id, disponivel FROM kubuka_posicoes WHERE empresa_id = ? AND local_id = ?').all(pedido.empresa_id, local.id).map((l) => [l.produto_id, l.disponivel]));
    const faltas = faltasDeStock(necessario, disponiveis, new Map());
    if (faltas.length) {
      const nome = (id) => store.obter('produtos', id)?.nome ?? id;
      throw new ErroHttp(409, `Stock disponível insuficiente: ${faltas.map((f) => `${nome(f.produto_id)} (precisa ${f.necessario}, disponível ${f.disponivel})`).join('; ')}.`);
    }
  }

  /** Matriz de permissões por função (T53h): quem tem cadastro de equipa ATIVO fica limitado à sua função; sem cadastro vale só o perfil. */
  function exigirFuncao(usuario, acao) {
    const cad = store.todos('cadastros_equipa').find((c) => !c.arquivado && c.user_id === usuario.id && c.estado_acesso === 'ATIVO' && (c.empresa_id ?? null) === (usuario.empresa_id ?? null));
    if (!cad) return;
    const d = exigirAcao(cad.funcao, acao);
    if (!d.ok) throw new ErroHttp(d.estado, d.erro);
  }

  function submeter(usuario, pedidoId) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    exigirFuncao(usuario, 'submeter_pedido');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      if (pedido.status !== 'RASCUNHO') throw new ErroHttp(409, 'Pedido não está em rascunho.');
      verificarPedido(pedido);
      return registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, definir: { status: 'ENVIADO' } });
    });
  }

  function aprovar(usuario, pedidoId) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    if (!podeDecidirPedido(usuario)) throw new ErroHttp(403, 'Só a gestão aprova pedidos.');
    exigirFuncao(usuario, 'aprovar_pedido');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      if (pedido.status !== 'ENVIADO') throw new ErroHttp(409, 'Pedido não está em estado ENVIADO.');
      verificarPedido(pedido);
      verificarStockDisponivel(pedido);
      nucleo.kubuka.reservarPedido(usuario, pedido);
      const agora = new Date().toISOString();
      const condicao = pedido.modalidade_pagamento === 'CREDITO' ? store.todos('crm_condicoes_pagamento').find((c) => c.cliente_id === pedido.cliente_id && c.ativo && !c.arquivado) : null;
      const prazo = condicao ? Number(condicao.prazo_dias) : 0;
      return registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, definir: {
        status: 'APROVADO', aprovado_por: usuario.id, aprovado_em: agora, prazo_dias: prazo || null, data_vencimento: vencimentoPedido(prazo, pedido.criado_em ?? agora, agora),
      } });
    });
  }

  function rejeitar(usuario, pedidoId) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    if (!podeDecidirPedido(usuario)) throw new ErroHttp(403, 'Só a gestão rejeita pedidos.');
    exigirFuncao(usuario, 'rejeitar_pedido');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      if (!['ENVIADO', 'APROVADO'].includes(pedido.status)) throw new ErroHttp(409, 'Pedido não pode ser rejeitado.');
      if (vazio(pedido.motivo_cancelamento)) throw new ErroHttp(422, 'Escreva o motivo da rejeição (no motivo) e grave antes.');
      if (store.todos('kubuka_entregas').some((e) => e.pedido_id === pedido.id && !['CANCELADA', 'RECUSADA'].includes(e.status))) throw new ErroHttp(409, 'Pedido tem entrega activa; cancele a entrega primeiro.');
      nucleo.kubuka.libertarReservaPedido(usuario, pedido);
      return registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, definir: { status: 'REJEITADO', cancelado_em: new Date().toISOString() } });
    });
  }

  function novaEntrega(usuario, pedidoId) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    exigirFuncao(usuario, 'criar_entrega');
    const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
    if (!['CONFIRMADO', 'PARCIAL'].includes(pedido.status)) throw new ErroHttp(409, 'O pedido não está à espera de entrega.');
    const ativa = store.todos('kubuka_entregas').find((e) => e.pedido_id === pedido.id && ['PLANEADA', 'EM_ROTA'].includes(e.status));
    if (ativa) throw new ErroHttp(409, `Já existe a entrega ${ativa.numero} em curso.`);
    return nucleo.kubuka.planearEntrega(usuario, pedido);
  }

  function cancelar(usuario, pedidoId) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    exigirFuncao(usuario, 'cancelar_pedido');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      if (vazio(pedido.motivo_cancelamento)) throw new ErroHttp(422, 'Escreva o motivo do cancelamento e grave antes.');
      if (!['RASCUNHO', 'ENVIADO', 'APROVADO', 'CONFIRMADO'].includes(pedido.status)) throw new ErroHttp(409, 'Pedido já saiu para entrega: não se cancela.');
      for (const e of store.todos('kubuka_entregas').filter((x) => x.pedido_id === pedido.id && x.status === 'PLANEADA')) {
        if (vazio(e.motivo)) registros.atualizar(usuario, 'kubuka_entregas', e.id, { motivo: `Pedido cancelado: ${pedido.motivo_cancelamento}` }, { porServico: true });
        nucleo.kubuka.cancelar(usuario, e.id);
      }
      nucleo.kubuka.libertarReservaPedido(usuario, pedido);
      const r = registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, definir: { status: 'CANCELADO', cancelado_em: new Date().toISOString() } });
      if (pedido.status !== 'RASCUNHO') {
        nucleo.crm.registrarInteracao(usuario, {
          empresaId: pedido.empresa_id, clienteId: pedido.cliente_id, tipo: 'PEDIDO_CANCELADO', origem: 'QUERO', recurso: 'quero_pedidos', referenciaId: pedido.id,
          resumo: `Pedido ${pedido.numero} cancelado: ${pedido.motivo_cancelamento}`,
        });
      }
      return r;
    });
  }

  function aceitarOferta(usuario, ofertaId) {
    registros.exigir(usuario, 'editar', 'quero_ofertas');
    return store.transacao(() => {
      const oferta = registros.obterNoEscopo(usuario, 'quero_ofertas', ofertaId);
      if (oferta.status !== 'ENVIADA' && oferta.status !== 'VISTA') throw new ErroHttp(409, 'Esta oferta já não está em aberto.');
      const demanda = registros.obterNoEscopo(usuario, 'quero_demandas', oferta.demanda_id);
      for (const o of store.todos('quero_ofertas').filter((x) => x.demanda_id === demanda.id && x.id !== oferta.id && (x.status === 'ENVIADA' || x.status === 'VISTA'))) {
        registros.atualizar(usuario, 'quero_ofertas', o.id, {}, { porServico: true, definir: { status: 'RECUSADA' } });
      }
      registros.atualizar(usuario, 'quero_ofertas', oferta.id, {}, { porServico: true, definir: { status: 'ACEITE' } });
      registros.atualizar(usuario, 'quero_demandas', demanda.id, { status: 'ACEITE' }, { porServico: true });
      const pedido = registros.criar(usuario, 'quero_pedidos', { empresa_id: oferta.empresa_id, cliente_id: demanda.cliente_id, canal: 'APP' }, {
        definir: { demanda_id: demanda.id, oferta_id: oferta.id },
      });
      registros.criar(usuario, 'quero_pedido_itens', {
        empresa_id: oferta.empresa_id, pedido_id: pedido.id, produto_id: oferta.produto_id,
        quantidade: demanda.quantidade, preco_unitario_kz: oferta.preco_unitario_kz, preco_origem: 'OFERTA',
      }, { porServico: true });
      return pedido;
    });
  }

  /** Réplica de markOffersViewed: só o dono da demanda abre as ofertas; as ENVIADAS passam a VISTA. */
  function marcarOfertasVistas(usuario, demandaId) {
    registros.exigir(usuario, 'editar', 'quero_ofertas');
    return store.transacao(() => {
      const demanda = registros.obterNoEscopo(usuario, 'quero_demandas', demandaId);
      const estados = store.todos('quero_ofertas').filter((o) => o.demanda_id === demanda.id);
      try {
        marcarVistas(usuario.id, String(demanda.criado_por ?? ''), estados.map((o) => o.status));
      } catch (e) {
        if (e instanceof ErroNegociacao) throw new ErroHttp(e.status, e.message);
        throw e;
      }
      let marcadas = 0;
      for (const o of estados.filter((x) => x.status === 'ENVIADA')) {
        registros.atualizar(usuario, 'quero_ofertas', o.id, {}, { porServico: true, definir: { status: 'VISTA' } });
        marcadas += 1;
      }
      return { ok: true, marcadas };
    });
  }

  /** Produto por código (SKU ou EAN) no catálogo da empresa. O QUERO nunca cria produtos. */
  function produtoPorCodigo(empresaId, codigo) {
    const c = String(codigo ?? '').trim();
    const p = store.todos('produtos').find((x) => x.empresa_id === empresaId && !x.arquivado
      && ((x.sku && x.sku.toUpperCase() === c.toUpperCase()) || (x.ean && x.ean === c.replace(/\D/g, ''))));
    if (!p) throw new ErroHttp(422, `Produto "${c}" não existe no catálogo: o pedido foi recusado (o QUERO não cria produtos).`, { codigo: c });
    if (p.status !== 'ATIVO') throw new ErroHttp(422, `Produto "${p.nome}" não está ativo no catálogo: o pedido foi recusado.`, { codigo: c });
    return p;
  }

  /**
   * Pedido completo vindo de um canal (app QUERO, WhatsApp, Instagram, loja…).
   * corpo: { request_id, empresa_id?, canal, cliente: { nome, telefone?, nif?, … }, itens: [{ codigo, quantidade, preco_unitario_kz? }],
   *          loja_id?, endereco_entrega?, observacoes?, confirmar? (padrão true) }
   */
  function criarPedido(usuario, corpo = {}) {
    registros.exigir(usuario, 'criar', 'quero_pedidos');
    exigirFuncao(usuario, 'criar_pedido');
    const empresaId = usuario.empresa_id ?? corpo.empresa_id;
    if (!empresaId) throw new ErroHttp(422, 'Indique a empresa (empresa_id).');
    const requestId = String(corpo.request_id ?? '').trim();
    if (!/^[A-Za-z0-9:_.-]{6,120}$/.test(requestId)) throw new ErroHttp(422, 'request_id em falta ou inválido (6 a 120 caracteres).');
    const itens = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itens.length || itens.length > MAX_LINHAS) throw new ErroHttp(422, `Envie de 1 a ${MAX_LINHAS} produtos.`);

    return store.transacao(() => {
      // 0. Idempotência: mesmo envio → mesmo pedido.
      const visto = store.db.prepare('SELECT resultado_id FROM idempotencia WHERE empresa_id = ? AND operacao = ? AND request_id = ?').get(empresaId, OPERACAO, requestId);
      if (visto?.resultado_id) return { ...registros.obter(usuario, 'quero_pedidos', visto.resultado_id), _repetido: true };
      store.db.prepare('INSERT INTO idempotencia (empresa_id, operacao, request_id) VALUES (?, ?, ?)').run(empresaId, OPERACAO, requestId);

      // 1. Cliente do CRM (reutiliza por telefone/NIF).
      const { cliente, reutilizado } = nucleo.crm.obterOuCriarCliente(usuario, empresaId, corpo.cliente ?? {}, { origem: 'QUERO', requestId });

      // 2. Produtos do catálogo (todos têm de existir, senão o pedido inteiro é recusado).
      const linhas = new Map();
      for (const l of itens) {
        const produto = produtoPorCodigo(empresaId, l.codigo);
        if (linhas.has(produto.id)) throw new ErroHttp(422, `O produto "${produto.nome}" aparece duas vezes: junte as quantidades numa linha.`);
        linhas.set(produto.id, { produto, quantidade: l.quantidade, preco: l.preco_unitario_kz });
      }

      // 3. Pedido + linhas. Preço: o enviado (negociado) ou o de tabela se existir; senão fica vazio.
      const pedido = registros.criar(usuario, 'quero_pedidos', {
        empresa_id: empresaId, cliente_id: cliente.id, canal: corpo.canal ?? 'APP', loja_id: corpo.loja_id,
        endereco_entrega: corpo.endereco_entrega, observacoes: corpo.observacoes, modalidade_pagamento: corpo.modalidade_pagamento,
      }, { porServico: true, requestId, definir: { request_id: requestId } });
      for (const { produto, quantidade, preco } of linhas.values()) {
        const temPreco = !vazio(preco);
        registros.criar(usuario, 'quero_pedido_itens', {
          empresa_id: empresaId, pedido_id: pedido.id, produto_id: produto.id, quantidade,
          ...(temPreco ? { preco_unitario_kz: preco, preco_origem: 'NEGOCIADO' } : vazio(produto.preco_kz) ? {} : { preco_origem: 'TABELA' }),
        }, { porServico: true, requestId });
      }

      // 4–7. Confirmar (stock, entrega, histórico) — só se nada faltar; senão fica rascunho e diz o que falta.
      const faltas = faltasParaConfirmar(itensDo(pedido.id));
      const final = corpo.confirmar !== false && !faltas.length ? confirmar(usuario, pedido.id, { requestId }) : registros.obter(usuario, 'quero_pedidos', pedido.id);
      store.db.prepare('UPDATE idempotencia SET resultado_tipo = ?, resultado_id = ? WHERE empresa_id = ? AND operacao = ? AND request_id = ?')
        .run('quero_pedidos', pedido.id, empresaId, OPERACAO, requestId);
      return { ...final, _cliente_reutilizado: reutilizado, _faltas: faltas, _total_kz: totalPedido(itensDo(pedido.id)) };
    });
  }

  /**
   * Venda direta (réplica de registrarVendaOlive): pedido A_VISTA → submeter → aprovar (stock) → confirmar → entrega imediata
   * (baixa de stock) → venda reconhecida. Só a gestão; cliente da empresa e produtos do catálogo; reenvio (request_id) não duplica.
   * corpo: { request_id, cliente_id, recebedor?, itens: [{ produto_id, quantidade, preco_unitario_kz? }] }
   */
  function vendaDireta(usuario, corpo = {}) {
    registros.exigir(usuario, 'criar', 'quero_pedidos');
    if (!podeDecidirPedido(usuario)) throw new ErroHttp(403, 'Só a gestão regista venda direta.');
    exigirFuncao(usuario, 'criar_pedido');
    exigirFuncao(usuario, 'aprovar_pedido');
    const rid = String(corpo.request_id ?? '').trim();
    if (!/^[A-Za-z0-9:_.-]{6,120}$/.test(rid)) throw new ErroHttp(422, 'request_id em falta ou inválido (6 a 120 caracteres).');
    const itens = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itens.length || itens.length > MAX_LINHAS) throw new ErroHttp(422, `Envie de 1 a ${MAX_LINHAS} produtos.`);
    for (const i of itens) if (vazio(i.produto_id) || !(Number(i.quantidade) > 0)) throw new ErroHttp(422, 'Cada linha exige produto_id e quantidade > 0.');
    if (new Set(itens.map((i) => i.produto_id)).size !== itens.length) throw new ErroHttp(422, 'Produto repetido: junte as quantidades numa linha.');
    return store.transacao(() => {
      const cliente = vazio(corpo.cliente_id) ? null : store.obter('crm_clientes', String(corpo.cliente_id));
      if (!cliente || cliente.arquivado) throw new ErroHttp(404, 'Cliente não encontrado.');
      if (usuario.empresa_id && cliente.empresa_id !== usuario.empresa_id) throw new ErroHttp(403, 'Cliente não pertence à empresa da sessão.');
      // Administrador (sem empresa): age na empresa do cliente; um empresa_id enviado tem de coincidir.
      if (!vazio(corpo.empresa_id) && String(corpo.empresa_id) !== String(cliente.empresa_id)) throw new ErroHttp(422, 'O cliente pertence a outra empresa.');
      const operador = usuario.empresa_id ? usuario : { ...usuario, empresa_id: cliente.empresa_id };
      const recebedor = String(corpo.recebedor ?? cliente.nome ?? '').trim();
      if (!recebedor) throw new ErroHttp(400, 'Indique quem recebeu a mercadoria.');
      const repetido = store.todos('quero_pedidos').find((p) => p.empresa_id === cliente.empresa_id && p.request_id === `PED:${rid}` && !p.arquivado);
      if (repetido) {
        const venda = store.todos('quero_vendas').find((v) => v.pedido_id === repetido.id && !v.arquivado) ?? null;
        return { pedido: registros.obter(operador, 'quero_pedidos', repetido.id), venda, _repetido: true };
      }
      const pedido = registros.criar(operador, 'quero_pedidos', { empresa_id: cliente.empresa_id, cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' },
        { porServico: true, requestId: `PED:${rid}`, definir: { request_id: `PED:${rid}` } });
      for (const l of itens) {
        const produto = store.obter('produtos', String(l.produto_id));
        if (!produto || produto.empresa_id !== cliente.empresa_id || produto.status !== 'ATIVO') throw new ErroHttp(422, 'Produto fora do catálogo ativo da empresa: venda recusada.');
        const temPreco = !vazio(l.preco_unitario_kz);
        registros.criar(operador, 'quero_pedido_itens', {
          empresa_id: cliente.empresa_id, pedido_id: pedido.id, produto_id: produto.id, quantidade: l.quantidade,
          ...(temPreco ? { preco_unitario_kz: l.preco_unitario_kz, preco_origem: 'NEGOCIADO' } : vazio(produto.preco_kz) ? {} : { preco_origem: 'TABELA' }),
        }, { porServico: true, requestId: `PED:${rid}` });
      }
      submeter(operador, pedido.id);
      aprovar(operador, pedido.id);
      const confirmado = confirmar(operador, pedido.id, { requestId: `PED:${rid}` });
      const entregaId = confirmado._entrega.id;
      registros.atualizar(operador, 'kubuka_entregas', entregaId, {}, { porServico: true, definir: { recebedor } });
      nucleo.kubuka.sair(operador, entregaId);
      nucleo.kubuka.entregar(operador, entregaId);
      const venda = registros.criar(operador, 'quero_vendas', { empresa_id: cliente.empresa_id, pedido_id: pedido.id }, { requestId: `VD:${rid}` });
      return { pedido: registros.obter(operador, 'quero_pedidos', pedido.id), entrega_id: entregaId, venda };
    });
  }

  /**
   * Anulação manual de pedido/venda (réplica de anularOlive): `prever: true` só devolve cenário e bloqueios (nada se altera).
   * Executar exige motivo ≥ 5 e request_id; bloqueio → 409 sem alterar nada. Efeitos, tudo na mesma transação:
   * entregas planeadas canceladas (stock volta), venda confirmada anulada por evento CANCELAMENTO_VENDA (documento preservado),
   * pedido cancelado e, com recebido validado, reembolso SOLICITADO (autorização e confirmação seguem no Financeiro). Reenvio não repete.
   * corpo: { pedido_id, motivo, request_id, prever? }
   */
  function anularPedido(usuario, corpo = {}) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    exigirFuncao(usuario, 'cancelar_pedido');
    const pedidoId = String(corpo.pedido_id ?? '').trim();
    if (!pedidoId) throw new ErroHttp(422, 'Indique o pedido (pedido_id).');
    const comoHttp = (fn) => { try { return fn(); } catch (e) { if (e instanceof ErroAnulacao) throw new ErroHttp(e.status, e.message); throw e; } };
    const num = (v) => Number(v) || 0;
    const entradaDe = (pedido) => {
      const entregas = store.todos('kubuka_entregas').filter((e) => e.pedido_id === pedido.id && !e.arquivado);
      const retornos = store.todos('kubuka_retornos').filter((r) => !r.arquivado && ['PENDENTE', 'RECEBIDA_PARCIAL'].includes(r.status));
      return {
        perfil: usuario.papel,
        pedido: { status: pedido.status, ambiente_teste: pedido.ambiente_teste === true, conta_contratante_id: pedido.conta_contratante_id ?? undefined },
        perfilTeste: usuario.ambiente_teste === true, contaPerfil: usuario.conta_contratante_id ?? undefined,
        entregas: entregas.map((e) => ({ status: String(e.status), devolucao_pendente: retornos.some((r) => r.entrega_id === e.id) })),
        vendas: store.todos('quero_vendas').filter((v) => v.pedido_id === pedido.id && !v.arquivado).map((v) => ({ status: String(v.status), valor_liquido: num(v.valor_liquido) })),
        pagamentos: pagamentosDo(pedido.id).map((p) => ({ status: String(p.status), valor: num(p.valor) })),
      };
    };
    if (corpo.prever === true) {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      return comoHttp(() => preverAnulacao(entradaDe(pedido)));
    }
    const rid = String(corpo.request_id ?? '').trim();
    if (!/^[A-Za-z0-9:_.-]{6,120}$/.test(rid)) throw new ErroHttp(422, 'request_id em falta ou inválido (6 a 120 caracteres).');
    return store.transacao(() => {
      const pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', pedidoId);
      const visto = store.db.prepare('SELECT resultado_id FROM idempotencia WHERE empresa_id = ? AND operacao = ? AND request_id = ?').get(pedido.empresa_id, 'quero.anulacao', rid);
      if (visto?.resultado_id) return { pedido: registros.obter(usuario, 'quero_pedidos', pedido.id), _repetido: true };
      if (['CANCELADO', 'REJEITADO'].includes(pedido.status) || store.todos('quero_vendas').some((v) => v.pedido_id === pedido.id && v.status === 'ANULADA' && !v.arquivado)) throw new ErroHttp(409, 'O pedido já está anulado, cancelado ou rejeitado: nada a anular.');
      const previsao = comoHttp(() => preverAnulacao(entradaDe(pedido)));
      const { motivo, cenario } = comoHttp(() => validarExecucaoAnulacao({ motivo: String(corpo.motivo ?? ''), request_id: rid }, previsao));
      const agora = new Date().toISOString();
      const entregas = store.todos('kubuka_entregas').filter((e) => e.pedido_id === pedido.id && !e.arquivado);
      const porReceber = entregas.some((e) => ['ENTREGUE', 'PARCIAL'].includes(String(e.status)));
      for (const e of entregas.filter((x) => x.status === 'PLANEADA')) {
        if (vazio(e.motivo)) registros.atualizar(usuario, 'kubuka_entregas', e.id, { motivo: `Pedido anulado: ${motivo}`.slice(0, 300) }, { porServico: true });
        nucleo.kubuka.cancelar(usuario, e.id);
      }
      let venda = store.todos('quero_vendas').find((v) => v.pedido_id === pedido.id && v.status === 'CONFIRMADA' && !v.arquivado) ?? null;
      if (venda) {
        const saldo = saldoEventos(store.todos('quero_eventos_venda').filter((e) => e.venda_id === venda.id));
        if (saldo > 0) {
          registros.criar(usuario, 'quero_eventos_venda', { empresa_id: venda.empresa_id }, { porServico: true, definir: {
            venda_id: venda.id, pedido_id: pedido.id, tipo: 'CANCELAMENTO_VENDA', valor: -Math.round(saldo), mes: mesLuanda(agora), data_hora: agora,
            responsavel_id: usuario.id, motivo: `Anulação manual: ${motivo.slice(0, 200)}`, request_id: `ANUL:${venda.id}`,
          } });
        }
        venda = registros.atualizar(usuario, 'quero_vendas', venda.id, {}, { porServico: true, definir: {
          status: 'ANULADA', cancelada_em: agora, cancelada_por: usuario.id, valor_cancelado: Math.round(saldo), valor_liquido: 0, motivo_cancelamento: motivo, mercadoria_por_receber: porReceber,
        } });
      }
      // O pedido só passa a CANCELADO por uma transição que a base permite (até CONFIRMADO); um pedido já em entrega/entregue mantém o estado,
      // e a anulação fica na venda (ANULADA, mercadoria por receber) e no motivo — mudar essa regra da base é decisão do dono.
      nucleo.kubuka.libertarReservaPedido(usuario, pedido);
      const cancelavel = ['RASCUNHO', 'ENVIADO', 'APROVADO', 'CONFIRMADO'].includes(pedido.status);
      registros.atualizar(usuario, 'quero_pedidos', pedido.id, {}, { porServico: true, definir: cancelavel ? { status: 'CANCELADO', cancelado_em: agora, motivo_cancelamento: motivo } : { motivo_cancelamento: motivo } });
      let reembolso = null;
      const pend = previsao.pendencias.find((p) => p.tipo === 'reembolso');
      if (pend && pend.valor > 0) {
        reembolso = registros.criar(usuario, 'quero_reembolsos', { pedido_id: pedido.id, valor: pend.valor, motivo: `Anulação do pedido ${pedido.numero ?? pedido.id}: ${motivo}`.slice(0, 300) }, { porServico: true, requestId: `ANUL:${rid}` });
      }
      if (pedido.status !== 'RASCUNHO') {
        nucleo.crm.registrarInteracao(usuario, {
          empresaId: pedido.empresa_id, clienteId: pedido.cliente_id, tipo: 'PEDIDO_CANCELADO', origem: 'QUERO', recurso: 'quero_pedidos', referenciaId: pedido.id,
          resumo: `Pedido ${pedido.numero} anulado: ${motivo}`,
        });
      }
      store.db.prepare('INSERT INTO idempotencia (empresa_id, operacao, request_id, resultado_tipo, resultado_id) VALUES (?, ?, ?, ?, ?)').run(pedido.empresa_id, 'quero.anulacao', rid, 'quero_pedidos', pedido.id);
      return { cenario, pedido: registros.obter(usuario, 'quero_pedidos', pedido.id), venda, reembolso, mercadoria_por_receber: porReceber, _repetido: false };
    });
  }

  /**
   * Cancelamento em lote de vendas confirmadas de pedidos entregues (réplica de cancelarVendasLoteOlive). Só admin/gestor.
   * Modos: `prever` (lista elegíveis e bloqueados, nada muda), `lote` (todos os elegíveis) e `selecao` (só os pedido_ids indicados).
   * Elegível: venda CONFIRMADA, pedido ENTREGUE/PARCIAL, com entregas todas fechadas e sem devolução pendente; com pagamentos por
   * estornar fica bloqueado. Executar exige motivo ≥ 5; cada pedido é anulado por `anularPedido` (uma transação cada, request_id
   * `<base>:<pedido>`), no máximo `limite` por chamada (1–20, omissão 6): repetir a chamada enquanto `restantes` > 0.
   * Não-elegível na hora (409) vai para `pendentes`; outro erro para `falhados`. O stock não é reposto: a mercadoria fica por receber.
   * corpo: { modo?, ambiente_teste?, motivo, request_id, pedido_ids?, limite? }
   */
  function cancelarVendasLote(usuario, corpo = {}) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    const comoHttp = (fn) => { try { return fn(); } catch (e) { if (e instanceof ErroLote) throw new ErroHttp(e.status, e.message); throw e; } };
    comoHttp(() => podeCancelarEmLote(usuario.papel));
    const modo = comoHttp(() => lerModo(corpo.modo));
    const teste = corpo.ambiente_teste === true;
    const conta = usuario.conta_contratante_id ?? '';
    const retornos = store.todos('kubuka_retornos').filter((r) => !r.arquivado && ['PENDENTE', 'RECEBIDA_PARCIAL'].includes(r.status));
    const movimentosReserva = store.todos('kubuka_movimentos_stock').filter((m) => (m.tipo === 'RESERVA' || m.tipo === 'RESERVA_LIBERACAO') && m.origem_tipo === 'quero_pedido_itens');
    const candidatos = [];
    for (const v of store.todos('quero_vendas')) {
      if (v.arquivado || v.status !== 'CONFIRMADA') continue;
      let pedido;
      try { pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', v.pedido_id); } catch { continue; }
      if (!!pedido.ambiente_teste !== teste || (conta && (pedido.conta_contratante_id ?? '') !== conta) || pedido.arquivado) continue;
      const entregas = store.todos('kubuka_entregas').filter((e) => e.pedido_id === pedido.id && !e.arquivado);
      const itensIds = new Set(store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedido.id).map((i) => i.id));
      const bloqueio = classificarCandidato({
        pedido_status: String(pedido.status),
        entregas: entregas.map((e) => ({ status: String(e.status), devolucao_pendente: retornos.some((r) => r.entrega_id === e.id) })),
        pagamentos: pagamentosDo(pedido.id).map((p) => ({ status: String(p.status) })),
        reservas_ativas: temReservaAtiva(movimentosReserva.filter((m) => itensIds.has(m.origem_id)).map((m) => ({ produto_id: String(m.produto_id), tipo: String(m.tipo), quantidade: Number(m.quantidade) }))),
      });
      if (bloqueio === null) continue;
      candidatos.push({ venda_id: v.id, venda_numero: v.numero, pedido_id: pedido.id, pedido_numero: pedido.numero, valor: Math.round(Number(v.valor_liquido) || 0), data: v.data, ...(bloqueio ? { bloqueio } : {}) });
    }
    const elegiveis = candidatos.filter((c) => !c.bloqueio);
    if (modo === 'prever') return { modo, ambiente_teste: teste, total: candidatos.length, alvos: elegiveis.length, elegiveis, bloqueados: candidatos.filter((c) => c.bloqueio) };
    const exec = comoHttp(() => validarExecucaoLote({ modo, motivo: corpo.motivo, request_id: corpo.request_id ?? crypto.randomUUID(), pedido_ids: corpo.pedido_ids, limite: corpo.limite }));
    const alvos = exec.modo === 'selecao' ? elegiveis.filter((c) => exec.pedidoIds.includes(c.pedido_id)) : elegiveis;
    const concluidos = [];
    const pendentes = [];
    const falhados = [];
    for (const c of alvos.slice(0, exec.limite)) {
      try {
        const r = anularPedido(usuario, { pedido_id: c.pedido_id, motivo: exec.motivo, request_id: `${exec.requestId}:${c.pedido_id}` });
        concluidos.push({ pedido_id: c.pedido_id, pedido_numero: c.pedido_numero, venda_id: c.venda_id, venda_numero: c.venda_numero, valor_cancelado: r.venda?.valor_cancelado ?? 0, mercadoria_por_receber: r.mercadoria_por_receber === true, reembolso_id: r.reembolso?.id ?? null, idempotente: r._repetido === true });
      } catch (e) {
        const mensagem = e instanceof ErroHttp ? e.message : String(e?.message ?? e);
        if (e instanceof ErroHttp && e.status === 409) pendentes.push({ pedido_id: c.pedido_id, pedido_numero: c.pedido_numero, motivo: mensagem });
        else falhados.push({ pedido_id: c.pedido_id, pedido_numero: c.pedido_numero, venda_id: c.venda_id, erro: mensagem });
      }
    }
    const restantes = Math.max(0, alvos.length - concluidos.length - pendentes.length);
    return { modo, ambiente_teste: teste, request_id: exec.requestId, total_alvos: alvos.length, processados: concluidos.length + pendentes.length + falhados.length, restantes, concluidos, pendentes, falhados, resumo: { canceladas: concluidos.length, nao_elegiveis: pendentes.length, falhadas: falhados.length } };
  }

  /**
   * Reconciliação de anulações (réplica de reconciliarAnulacoesOlive). Só admin/gestor. `prever` lista as vendas CANCELADA que já têm a
   * reversão no livro (CANCELAMENTO_VENDA, saldo ≤ 0); `executar` (motivo ≥ 5, request_id) reclassifica-as para ANULADA. Não cria eventos,
   * não mexe no stock nem em reembolsos; repetir não muda nada. corpo: { modo?, ambiente_teste?, motivo, request_id }
   */
  function reconciliarAnulacoes(usuario, corpo = {}) {
    registros.exigir(usuario, 'editar', 'quero_vendas');
    const comoHttp = (fn) => { try { return fn(); } catch (e) { if (e instanceof ErroReconciliacao) throw new ErroHttp(e.status, e.message); throw e; } };
    comoHttp(() => podeReconciliar(usuario.papel));
    const modo = comoHttp(() => lerModoReconciliacao(corpo.modo));
    const teste = corpo.ambiente_teste === true;
    const conta = usuario.conta_contratante_id ?? '';
    const eventos = store.todos('quero_eventos_venda');
    const reclassificar = [];
    let jaAnuladas = 0;
    const ignoradas = [];
    for (const v of store.todos('quero_vendas')) {
      if (v.arquivado) continue;
      let pedido;
      try { pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', v.pedido_id); } catch { continue; }
      if (!!pedido.ambiente_teste !== teste || (conta && (pedido.conta_contratante_id ?? '') !== conta)) continue;
      const classe = classificarVenda({ status: String(v.status), eventos: eventos.filter((e) => e.venda_id === v.id).map((e) => ({ tipo: String(e.tipo), valor: Number(e.valor) || 0 })) });
      if (classe === 'ja_anulada') jaAnuladas++;
      else if (classe === 'reclassificar') reclassificar.push({ venda_id: v.id, numero: v.numero, pedido_id: pedido.id, valor_cancelado: Math.round(Number(v.valor_cancelado) || 0), status_atual: v.status });
      else if (v.status === 'CANCELADA') ignoradas.push({ venda_id: v.id, numero: v.numero, motivo: 'Sem reversão registada no livro: não se reclassifica' });
    }
    if (modo === 'prever') return { modo, ambiente_teste: teste, total_anuladas: reclassificar.length + jaAnuladas, a_reclassificar: reclassificar.length, ja_anuladas: jaAnuladas, anuladas: reclassificar, ignoradas };
    const exec = comoHttp(() => validarExecucaoReconciliacao({ modo, motivo: corpo.motivo, request_id: corpo.request_id }));
    return store.transacao(() => {
      for (const r of reclassificar) registros.atualizar(usuario, 'quero_vendas', r.venda_id, {}, { porServico: true, definir: { status: 'ANULADA' } });
      return { modo, ambiente_teste: teste, request_id: exec.requestId, motivo: exec.motivo, recuperadas: reclassificar.length, ja_anuladas: jaAnuladas, ignoradas, vendas: reclassificar.map((r) => r.venda_id) };
    });
  }

  /**
   * Reservas dos pedidos APROVADOS que ficaram sem movimento RESERVA no livro (Issue #241: aprovados antes do esquema 570). Só admin/gestor.
   * `prever` (omissão) lista as linhas em falta; `executar` grava a RESERVA de cada linha que ainda cabe no disponível conhecido e deixa
   * as outras em `sem_disponivel` (nunca reserva acima do disponível). Repetir não duplica. corpo: { modo?, ambiente_teste? }
   */
  function reconciliarReservas(usuario, corpo = {}) {
    registros.exigir(usuario, 'editar', 'quero_pedidos');
    const comoHttp = (fn) => { try { return fn(); } catch (e) { if (e instanceof ErroReconciliacao) throw new ErroHttp(e.status, e.message); throw e; } };
    comoHttp(() => podeReconciliar(usuario.papel));
    const modo = comoHttp(() => lerModoReconciliacao(corpo.modo));
    const teste = corpo.ambiente_teste === true;
    const conta = usuario.conta_contratante_id ?? '';
    const pedidos = [];
    for (const p of store.todos('quero_pedidos')) {
      if (p.arquivado || p.status !== 'APROVADO') continue;
      let pedido;
      try { pedido = registros.obterNoEscopo(usuario, 'quero_pedidos', p.id); } catch { continue; }
      if (!!pedido.ambiente_teste !== teste || (conta && (pedido.conta_contratante_id ?? '') !== conta)) continue;
      const r = nucleo.kubuka.reservasEmFalta(usuario, pedido, modo === 'executar');
      if (r.em_falta.length) pedidos.push({ pedido_id: pedido.id, pedido_numero: pedido.numero, ...r });
    }
    const soma = (campo) => pedidos.reduce((n, p) => n + p[campo].length, 0);
    return { modo, ambiente_teste: teste, pedidos_afetados: pedidos.length, linhas_em_falta: soma('em_falta'), reservadas: soma('criadas'), sem_disponivel: soma('sem_disponivel'), pedidos };
  }

  /**
   * Devolução de cliente com várias linhas (réplica de registar_devolucao_cliente, que recebe itens[]): cada linha vira um registo
   * de quero_devolucoes_cliente (request_id `<rid>:<n>`), todas na mesma transação — se uma linha falhar nenhuma fica. Reenvio com o
   * mesmo request_id devolve as linhas já registadas sem repetir stock nem abate. As travas por linha são as do recurso.
   * corpo: { request_id, pedido_id, motivo, recebedor_user_id, itens: [{ produto_id, quantidade, condicao? }] }
   */
  function devolucaoCliente(usuario, corpo = {}) {
    registros.exigir(usuario, 'criar', 'quero_devolucoes_cliente');
    const rid = String(corpo.request_id ?? '').trim();
    if (!/^[A-Za-z0-9:_.-]{6,50}$/.test(rid)) throw new ErroHttp(422, 'request_id em falta ou inválido (6 a 50 caracteres).');
    const itens = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itens.length || itens.length > MAX_LINHAS) throw new ErroHttp(422, `Envie de 1 a ${MAX_LINHAS} linhas.`);
    for (const i of itens) if (vazio(i.produto_id) || !(Number(i.quantidade) > 0)) throw new ErroHttp(422, 'Cada linha exige produto_id e quantidade > 0.');
    if (new Set(itens.map((i) => i.produto_id)).size !== itens.length) throw new ErroHttp(422, 'Produto repetido: junte as quantidades numa linha.');
    return store.transacao(() => {
      // Administrador (sem empresa): age na empresa do pedido; um empresa_id enviado tem de coincidir.
      const pedido = vazio(corpo.pedido_id) ? null : store.obter('quero_pedidos', String(corpo.pedido_id));
      if (pedido && !vazio(corpo.empresa_id) && String(corpo.empresa_id) !== String(pedido.empresa_id)) throw new ErroHttp(422, 'O pedido pertence a outra empresa.');
      const operador = usuario.empresa_id || !pedido ? usuario : { ...usuario, empresa_id: pedido.empresa_id };
      const ids = itens.map((_, n) => `${rid}:${n + 1}`);
      const feitas = store.todos('quero_devolucoes_cliente').filter((d) => ids.includes(String(d.request_id)) && (!operador.empresa_id || d.empresa_id === operador.empresa_id));
      if (feitas.length) return { devolucoes: feitas, _repetido: true };
      const devolucoes = itens.map((l, n) => registros.criar(operador, 'quero_devolucoes_cliente', {
        empresa_id: operador.empresa_id, pedido_id: corpo.pedido_id, produto_id: l.produto_id, quantidade: l.quantidade, condicao: l.condicao ?? 'CONFORME',
        motivo: corpo.motivo, recebedor_user_id: corpo.recebedor_user_id, request_id: ids[n],
      }));
      return { devolucoes, _repetido: false };
    });
  }

  /**
   * Quem pode receber uma devolução (lista da «Recebido por»): só utilizadores ativos da empresa de quem pede, com perfil de
   * PERFIS_RECEBEDOR_DEVOLUCAO, e só id e nome. Quem pode registar devoluções vê a lista sem ter `ler` em `usuarios`.
   */
  function recebedoresDevolucao(usuario, consulta = {}) {
    registros.exigir(usuario, 'criar', 'quero_devolucoes_cliente');
    // Administrador (sem empresa): usa a empresa escolhida no seletor (?empresa_id=); sem ela, lista vazia.
    const empresaId = usuario.empresa_id || (vazio(consulta.empresa_id) ? null : String(consulta.empresa_id));
    if (!empresaId) return [];
    return store.todos('usuarios')
      .filter((u) => u.empresa_id === empresaId && !u.arquivado && u.ativo && PERFIS_RECEBEDOR_DEVOLUCAO.includes(String(u.papel).toUpperCase()))
      .map((u) => ({ id: String(u.id), titulo: String(u.nome ?? u.email ?? u.id) }))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt'));
  }

  /** Apuramento das metas do mês (metasOlive): só perfis de venda/gestão; erros das regras viram erros HTTP. */
  function apurarMetasMes(usuario, consulta = {}) {
    try {
      return apuramentoDeMetas({ store, registros }, usuario, { mes: consulta.mes, vendedor_id: consulta.vendedor_id });
    } catch (e) {
      if (e instanceof ErroMeta) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }

  return {
    nome: 'quero',
    servicos: { proximoNumero, submeter, aprovar, rejeitar, confirmar, novaEntrega, cancelar, aceitarOferta, marcarOfertasVistas, criarPedido, vendaDireta, anularPedido, cancelarVendasLote, reconciliarAnulacoes, reconciliarReservas, devolucaoCliente, recebedoresDevolucao, apurarMetasMes, novoRequestId: () => crypto.randomUUID() },
  };
}
