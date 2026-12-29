import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { totalPedido } from '../regras.js';
import { exigirFuncaoEquipa } from '../../organizacao/regras.ts';

const KZ_MAX = 100000000000;
/** Estados do pedido que não aceitam pagamento (pagamentoOlive do Base44). */
export const PEDIDO_SEM_PAGAMENTO = ['RASCUNHO', 'CANCELADO', 'REJEITADO'] as const;

// tipo-unknown: registos lidos da base, de qualquer tipo
interface PagamentoRegisto { id?: string; valor?: unknown; status?: unknown }
// tipo-unknown: registos lidos da base, de qualquer tipo
interface ReembolsoRegisto { valor?: unknown; status?: unknown }
// tipo-unknown: valor de campo, de qualquer tipo
const kz = (v: unknown): number => Number(v) || 0;

/** Saldo em aberto do pedido: total menos os pagamentos não estornados (registados e validados contam). */
export function saldoPedido(total: number, pagamentos: readonly PagamentoRegisto[]): number {
  return total - pagamentos.filter((p) => p.status !== 'ESTORNADO').reduce((s, p) => s + kz(p.valor), 0);
}

/**
 * Cobertura de reembolsos ao estornar (coberturaReembolsos do Base44): depois do estorno, os recebimentos
 * VALIDADOS têm de cobrir os reembolsos não anulados (confirmados + comprometidos). Défice > 0 = estorno bloqueado.
 */
export function coberturaReembolsos(pagamento: PagamentoRegisto, pagamentosDoPedido: readonly PagamentoRegisto[], reembolsos: readonly ReembolsoRegisto[]) {
  const recebidoApos = pagamentosDoPedido.filter((p) => p.status === 'VALIDADO' && p.id !== pagamento.id).reduce((s, p) => s + kz(p.valor), 0);
  const vivos = reembolsos.filter((r) => r.status !== 'ANULADO');
  const confirmado = vivos.filter((r) => r.status === 'CONFIRMADO').reduce((s, r) => s + kz(r.valor), 0);
  const comprometido = vivos.filter((r) => r.status !== 'CONFIRMADO').reduce((s, r) => s + kz(r.valor), 0);
  const exigido = confirmado + comprometido;
  return { recebidoApos, confirmado, comprometido, exigido, deficit: Math.max(0, exigido - recebidoApos) };
}

/**
 * Pagamento de um pedido (réplica de Pagamento/pagamentoOlive do Base44). Nasce REGISTADO; só o administrador valida
 * e estorna (VALIDACAO/ESTORNO_PAGAMENTO; o papel FINANCEIRO não existe aqui). Valor, pedido e método não mudam:
 * corrige-se estornando e registando outro.
 */
export const queroPagamentos = definirRecurso({
  nome: 'quero_pagamentos',
  rotulo: 'Pagamentos',
  singular: 'Pagamento',
  icone: 'carrinho',
  campoTitulo: 'numero',
  ordemPadrao: '-numero',
  descricao: 'Recebimentos dos pedidos, em Kz inteiros: registar, validar e estornar.',
  campos: [
    { nome: 'numero', rotulo: 'Número', tipo: 'texto', somenteLeitura: true, max: 20, lista: true, busca: true },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (do pedido)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 200, lista: true },
    { nome: 'valor', rotulo: 'Valor (Kz)', tipo: 'inteiro', min: 1, max: KZ_MAX, obrigatorio: true, lista: true },
    { nome: 'data', rotulo: 'Data do pagamento', tipo: 'data', lista: true },
    { nome: 'metodo', rotulo: 'Método', tipo: 'enum', opcoes: [op('NUMERARIO', 'Numerário'), op('TRANSFERENCIA', 'Transferência'), op('MULTICAIXA', 'Multicaixa'), op('DEPOSITO', 'Depósito'), op('OUTRO', 'Outro')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'referencia', rotulo: 'Referência', tipo: 'texto', max: 120 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 500 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('REGISTADO', 'Registado (por validar)', 'amarelo'), op('VALIDADO', 'Validado', 'verde'), op('ESTORNADO', 'Estornado', 'cinza')], somenteLeitura: true, padrao: 'REGISTADO', lista: true, filtro: true },
    { nome: 'validado_por', rotulo: 'Validado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'validado_em', rotulo: 'Validado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'estornado_motivo', rotulo: 'Motivo do estorno', tipo: 'textoLongo', max: 500, ajuda: 'Obrigatório para estornar.' },
    { nome: 'estornado_em', rotulo: 'Estornado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  distribuicoes: [{ titulo: 'Pagamentos por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_validar', rotulo: 'Por validar', teste: (r) => r.status === 'REGISTADO' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        // Dinheiro registado não se reescreve: estorna-se e regista-se outro.
        for (const k of ['pedido_id', 'valor', 'data', 'metodo'] as const) {
          if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'Pagamento registado: este campo não muda. Estorne e registe outro.';
        }
        if (atual.status === 'ESTORNADO') {
          for (const k of ['referencia', 'observacoes', 'estornado_motivo'] as const) if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'Pagamento estornado: nada muda.';
        }
        return;
      }
      const pedido = vazio(final.pedido_id) ? null : servicos.store.obter('quero_pedidos', String(final.pedido_id));
      if (!pedido) { erros.pedido_id = erros.pedido_id ?? 'Pedido não encontrado.'; return; }
      if ((PEDIDO_SEM_PAGAMENTO as readonly string[]).includes(String(pedido.status))) falhar(409, 'Pedido não permite pagamento no estado actual.');
      const itens = servicos.store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedido.id && !i.arquivado);
      const total = totalPedido(itens);
      if (total === null) return falhar(409, 'O pedido ainda não tem total calculável (faltam quantidade ou preço): não aceita pagamento.');
      const doPedido = servicos.store.todos('quero_pagamentos').filter((p) => p.pedido_id === pedido.id && !p.arquivado);
      const saldo = saldoPedido(total, doPedido);
      if (kz(final.valor) > saldo) falhar(409, `Valor excede saldo em aberto (saldo ${saldo} Kz, pedido ${kz(final.valor)} Kz).`);
      // Tudo o que identifica o pedido vem dele; o número é do servidor.
      fixar('cliente_id', String(pedido.cliente_id ?? ''));
      const cliente = vazio(pedido.cliente_id) ? null : servicos.store.obter('crm_clientes', String(pedido.cliente_id));
      fixar('cliente_nome', String(cliente?.nome ?? ''));
      if (vazio(final.data)) fixar('data', new Date().toISOString().slice(0, 10));
      fixar('status', 'REGISTADO');
      const empresa = pedido.empresa_id ?? usuario.empresa_id ?? null;
      const maior = servicos.store.todos('quero_pagamentos').filter((p) => p.empresa_id === empresa).reduce((a, p) => Math.max(a, Number(String(p.numero).slice(3)) || 0), 0);
      fixar('numero', `PG-${String(maior + 1).padStart(6, '0')}`);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pagamento não se arquiva: estorne-o.'); },
  },
  acoes: [
    { chave: 'validar', rotulo: 'Validar pagamento', icone: 'acao', permissao: 'editar', visivel: (r, u) => r.status === 'REGISTADO' && ehAdmin(u),
      executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'quero_pagamentos', String(registro.id), {}, { porServico: true, definir: { status: 'VALIDADO', validado_por: usuario.id, validado_em: new Date().toISOString() } }) },
    { chave: 'estornar', rotulo: 'Estornar pagamento', icone: 'alerta', permissao: 'editar', visivel: (r, u) => r.status !== 'ESTORNADO' && ehAdmin(u) && !vazio(r.estornado_motivo),
      confirmar: { titulo: 'Estornar o pagamento?', texto: 'O recebimento fica preservado como estornado e deixa de contar no saldo do pedido.', rotulo: 'Estornar' },
      executar: ({ registro, usuario, servicos }) => {
        exigirFuncaoEquipa(servicos.store, usuario, 'estornar');
        const doPedido = servicos.store.todos('quero_pagamentos').filter((p) => p.pedido_id === registro.pedido_id && !p.arquivado);
        const reembolsos = servicos.store.todos('quero_reembolsos').filter((r) => r.pedido_id === registro.pedido_id && !r.arquivado);
        const cob = coberturaReembolsos(registro, doPedido, reembolsos.map((r) => ({ valor: r.valor, status: r.status })));
        if (cob.deficit > 0) throw Object.assign(new Error(`Estorno bloqueado: reembolsos ${cob.exigido} Kz sem cobertura.`), { status: 409 });
        return servicos.registros.atualizar(usuario, 'quero_pagamentos', String(registro.id), {}, { porServico: true, definir: { status: 'ESTORNADO', estornado_em: new Date().toISOString() } });
      } },
  ],
});

/**
 * Despesa (réplica de Despesa/despesaOlive): valor > 0 em Kz, descrição, categoria e data obrigatórias.
 * Despesa contabilizada está trancada: só se muda com o procedimento de correção (motivo obrigatório, fica no texto).
 */
export const queroDespesas = definirRecurso({
  nome: 'quero_despesas',
  rotulo: 'Despesas',
  singular: 'Despesa',
  icone: 'carrinho',
  campoTitulo: 'descricao',
  ordemPadrao: '-data',
  descricao: 'Despesas da operação, em Kz inteiros.',
  campos: [
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', obrigatorio: true, max: 80, lista: true, filtro: true },
    { nome: 'valor', rotulo: 'Valor (Kz)', tipo: 'inteiro', min: 1, max: KZ_MAX, obrigatorio: true, lista: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'fornecedor', rotulo: 'Fornecedor', tipo: 'texto', max: 120 },
    { nome: 'referencia', rotulo: 'Referência', tipo: 'texto', max: 120 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 1000 },
    { nome: 'motivo_correcao', rotulo: 'Motivo da correção', tipo: 'texto', max: 300, ajuda: 'Obrigatório para corrigir uma despesa contabilizada.' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('REGISTADA', 'Registada', 'azul'), op('CONTABILIZADA', 'Contabilizada', 'cinza')], somenteLeitura: true, padrao: 'REGISTADA', lista: true, filtro: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  distribuicoes: [{ titulo: 'Despesas por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (!atual) { fixar('status', 'REGISTADA'); fixar('motivo_correcao', null); return; }
      if (atual.status === 'CONTABILIZADA') {
        const motivo = String(final.motivo_correcao ?? '').trim();
        if (!motivo) { erros.motivo_correcao = 'Despesa contabilizada: use a correção e indique o motivo.'; return; }
        // O motivo fica no texto, com a data, e o campo volta a vazio.
        fixar('observacoes', `${String(atual.observacoes ?? '')} [CORREÇÃO ${new Date().toISOString().slice(0, 10)}: ${motivo}]`.trim());
      }
      fixar('motivo_correcao', null);
    },
    // T58r: editar uma despesa deixa operação de controlo e registo de auditoria (corrigida = estava contabilizada).
    depois({ acao, atual, registro, usuario, servicos }) {
      if (acao !== 'editar' || !atual) return;
      const corrigida = atual.status === 'CONTABILIZADA';
      const motivo = corrigida ? /\[CORREÇÃO [\d-]+: ([^\]]*)\]\s*$/.exec(String(registro.observacoes ?? ''))?.[1] : undefined;
      servicos.crm.auditarEdicao(usuario, { entidade: 'Despesa', atual, registro, mode: corrigida ? 'corrigir' : 'editar', ...(motivo ? { motivo } : {}) });
    },
  },
});
