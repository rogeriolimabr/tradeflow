import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { totalPedido } from '../regras.js';
import { ErroReembolso, saldoReembolso, validarSolicitacao, validarAnulacao, validarConfirmacao, podeAutorizar, seloReembolso, type EstadoReembolso, type SaldoReembolso } from '../reembolso.ts';
import { saldoEventos } from './vendas.ts';

const KZ_MAX = 100000000000;
// tipo-unknown: valor de campo, de qualquer tipo
const num = (v: unknown): number => Number(v) || 0;
// tipo-unknown: registo lido da base, de qualquer tipo
type Linha = Record<string, unknown>;
interface Lojas { todos(nome: string): Linha[]; obter(nome: string, id: string): Linha | null | undefined }

/**
 * Saldo devido ao cliente num pedido: recebido VALIDADO menos o saldo actual da venda (eventos da venda do pedido;
 * sem venda, o total do pedido; total incalculável = nada devido). Reembolsos não anulados abatem-se ao disponível.
 */
export function saldoDoPedido(store: Lojas, pedidoId: string, excluirId?: string): SaldoReembolso {
  const recebido = store.todos('quero_pagamentos').filter((p) => p.pedido_id === pedidoId && !p.arquivado && p.status === 'VALIDADO').reduce((s, p) => s + num(p.valor), 0);
  const venda = store.todos('quero_vendas').filter((v) => v.pedido_id === pedidoId && !v.arquivado && (v.status === 'CONFIRMADA' || v.status === 'CANCELADA' || v.status === 'ANULADA')).at(-1);
  let saldoVenda: number;
  if (venda) saldoVenda = saldoEventos(store.todos('quero_eventos_venda').filter((e) => e.venda_id === venda.id));
  else saldoVenda = totalPedido(store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedidoId && !i.arquivado)) ?? recebido;
  const reembolsos = store.todos('quero_reembolsos').filter((r) => r.pedido_id === pedidoId && !r.arquivado).map((r) => ({ id: String(r.id), valor: num(r.valor), status: r.status as EstadoReembolso }));
  return saldoReembolso(recebido, Math.round(saldoVenda), reembolsos, excluirId);
}

const soAdmin = (usuario: Parameters<typeof ehAdmin>[0]): void => {
  if (!ehAdmin(usuario)) throw Object.assign(new Error('Só o administrador autoriza e confirma reembolsos.'), { status: 403 });
};

// tipo-unknown: erro apanhado, de qualquer tipo
const falhaDe = (e: unknown): never => {
  if (e instanceof ErroReembolso) throw Object.assign(new Error(e.message), { status: e.status });
  throw e;
};

/**
 * Reembolso (réplica de Reembolso/reembolsoOlive do Base44): SOLICITADO → AUTORIZADO → CONFIRMADO; anulável antes de pagar.
 * Quem solicita não autoriza (nem o administrador); só o administrador autoriza e confirma (o papel FINANCEIRO não existe aqui).
 */
export const queroReembolsos = definirRecurso({
  nome: 'quero_reembolsos',
  rotulo: 'Reembolsos',
  singular: 'Reembolso',
  icone: 'carrinho',
  campoTitulo: 'numero',
  ordemPadrao: '-numero',
  descricao: 'Devoluções de dinheiro ao cliente, em Kz inteiros: solicitar, autorizar, confirmar e anular.',
  campos: [
    { nome: 'numero', rotulo: 'Número', tipo: 'texto', somenteLeitura: true, max: 20, lista: true, busca: true },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (do pedido)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 200, lista: true },
    { nome: 'valor', rotulo: 'Valor (Kz)', tipo: 'inteiro', min: 1, max: KZ_MAX, obrigatorio: true, lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', obrigatorio: true, max: 300 },
    { nome: 'referencia', rotulo: 'Destino (IBAN/referência)', tipo: 'texto', max: 120 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('SOLICITADO', 'Solicitado', 'amarelo'), op('AUTORIZADO', 'Autorizado', 'azul'), op('CONFIRMADO', 'Confirmado', 'verde'), op('ANULADO', 'Anulado', 'cinza')], somenteLeitura: true, padrao: 'SOLICITADO', lista: true, filtro: true },
    { nome: 'solicitado_por', rotulo: 'Solicitado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'autorizado_por', rotulo: 'Autorizado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'autorizado_em', rotulo: 'Autorizado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'autorizacao_selo', rotulo: 'Selo da autorização', tipo: 'texto', somenteLeitura: true, max: 300, oculto: true },
    { nome: 'data_pagamento', rotulo: 'Data da transferência', tipo: 'data', ajuda: 'Obrigatória para confirmar; grave antes.' },
    { nome: 'comprovativo', rotulo: 'Comprovativo', tipo: 'texto', max: 300, ajuda: 'Obrigatório para confirmar; grave antes.' },
    { nome: 'confirmado_por', rotulo: 'Confirmado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'confirmado_em', rotulo: 'Confirmado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_anulacao', rotulo: 'Motivo da anulação', tipo: 'texto', max: 300, ajuda: 'Obrigatório (mínimo 5 caracteres) para anular; grave antes.' },
    { nome: 'anulado_por', rotulo: 'Anulado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'anulado_em', rotulo: 'Anulado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'aviso', rotulo: 'Aviso', tipo: 'texto', somenteLeitura: true, max: 300 },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  distribuicoes: [{ titulo: 'Reembolsos por estado', campo: 'status' }],
  pendencias: [
    { chave: 'por_autorizar', rotulo: 'Por autorizar', teste: (r) => r.status === 'SOLICITADO' },
    { chave: 'por_pagar', rotulo: 'Autorizados por pagar', teste: (r) => r.status === 'AUTORIZADO' },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      try {
        if (atual) {
          const fechado = atual.status === 'CONFIRMADO' || atual.status === 'ANULADO';
          for (const k of ['pedido_id', 'motivo'] as const) {
            if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = k === 'pedido_id' ? 'O reembolso não muda de pedido.' : 'Motivo registado: não muda.';
          }
          for (const k of ['valor', 'referencia', 'data_pagamento', 'comprovativo'] as const) {
            if (fechado && k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'Reembolso concluído: nada muda.';
          }
          if (!fechado && 'valor' in valores && num(valores.valor) !== num(atual.valor)) {
            const pedido = servicos.store.obter('quero_pedidos', String(atual.pedido_id));
            validarSolicitacao({ valor: num(final.valor), motivo: String(atual.motivo ?? ''), estadoPedido: String(pedido?.status ?? '') }, saldoDoPedido(servicos.store, String(atual.pedido_id), String(atual.id)));
          }
          return;
        }
        const pedido = vazio(final.pedido_id) ? null : servicos.store.obter('quero_pedidos', String(final.pedido_id));
        if (!pedido) { erros.pedido_id = erros.pedido_id ?? 'Pedido não encontrado.'; return; }
        const ok = validarSolicitacao({ valor: num(final.valor), motivo: String(final.motivo ?? ''), estadoPedido: String(pedido.status) }, saldoDoPedido(servicos.store, String(pedido.id)));
        fixar('motivo', ok.motivo);
        const cliente = vazio(pedido.cliente_id) ? null : servicos.store.obter('crm_clientes', String(pedido.cliente_id));
        fixar('cliente_id', String(pedido.cliente_id ?? ''));
        fixar('cliente_nome', String(cliente?.nome ?? ''));
        fixar('status', 'SOLICITADO');
        fixar('solicitado_por', usuario.id);
        for (const k of ['autorizado_por', 'autorizado_em', 'autorizacao_selo', 'confirmado_por', 'confirmado_em', 'motivo_anulacao', 'anulado_por', 'anulado_em', 'aviso']) fixar(k, null);
        const empresa = pedido.empresa_id ?? usuario.empresa_id ?? null;
        const maior = servicos.store.todos('quero_reembolsos').filter((r) => r.empresa_id === empresa).reduce((a, r) => Math.max(a, Number(String(r.numero).slice(3)) || 0), 0);
        fixar('numero', `RB-${String(maior + 1).padStart(6, '0')}`);
      } catch (e) { falhaDe(e); }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um reembolso não se arquiva: anula-se (antes de pagar).'); },
  },
  acoes: [
    { chave: 'autorizar', rotulo: 'Autorizar reembolso', icone: 'acao', permissao: 'editar', visivel: (r, u) => r.status === 'SOLICITADO' && ehAdmin(u) && r.solicitado_por !== u.id,
      executar: ({ registro, usuario, servicos }) => {
        soAdmin(usuario);
        try { podeAutorizar({ status: registro.status as EstadoReembolso, solicitado_por: String(registro.solicitado_por ?? '') }, { id: usuario.id, ativo: usuario.ativo !== false }); } catch (e) { falhaDe(e); }
        const selo = seloReembolso({ valor: num(registro.valor), cliente_id: String(registro.cliente_id ?? ''), pedido_id: String(registro.pedido_id), referencia: String(registro.referencia ?? '') });
        return servicos.registros.atualizar(usuario, 'quero_reembolsos', String(registro.id), {}, { porServico: true, definir: { status: 'AUTORIZADO', autorizado_por: usuario.id, autorizado_em: new Date().toISOString(), autorizacao_selo: selo, aviso: null } });
      } },
    { chave: 'confirmar', rotulo: 'Confirmar pagamento do reembolso', icone: 'acao', permissao: 'editar', visivel: (r, u) => r.status === 'AUTORIZADO' && ehAdmin(u),
      confirmar: { titulo: 'Confirmar o reembolso?', texto: 'Confirma que o dinheiro foi transferido ao cliente, com data e comprovativo.', rotulo: 'Confirmar' },
      executar: ({ registro, usuario, servicos }) => {
        soAdmin(usuario);
        let decisao;
        try {
          const saldo = saldoDoPedido(servicos.store, String(registro.pedido_id), String(registro.id));
          decisao = validarConfirmacao(
            { status: registro.status as EstadoReembolso, valor: num(registro.valor), cliente_id: String(registro.cliente_id ?? ''), pedido_id: String(registro.pedido_id), referencia: String(registro.referencia ?? ''), autorizacao_selo: String(registro.autorizacao_selo ?? '') },
            { data_pagamento: String(registro.data_pagamento ?? ''), comprovativo: String(registro.comprovativo ?? '') },
            saldo,
          );
        } catch (e) { return falhaDe(e); }
        const agora = new Date().toISOString();
        if (decisao.resultado === 'invalidar') {
          // Dados mudaram depois de autorizar: volta a SOLICITADO e tem de ser autorizado de novo (por outra pessoa).
          return servicos.registros.atualizar(usuario, 'quero_reembolsos', String(registro.id), {}, { porServico: true, definir: { status: 'SOLICITADO', autorizado_por: null, autorizado_em: null, autorizacao_selo: null, aviso: `Autorização invalidada: ${String(decisao.motivo)}.` } });
        }
        return servicos.registros.atualizar(usuario, 'quero_reembolsos', String(registro.id), {}, { porServico: true, definir: { status: 'CONFIRMADO', confirmado_por: usuario.id, confirmado_em: agora, aviso: null } });
      } },
    { chave: 'anular', rotulo: 'Anular reembolso', icone: 'alerta', permissao: 'editar', visivel: (r) => (r.status === 'SOLICITADO' || r.status === 'AUTORIZADO') && String(r.motivo_anulacao ?? '').trim().length >= 5,
      confirmar: { titulo: 'Anular o reembolso?', texto: 'O reembolso deixa de contar no saldo devido ao cliente. Não se anula depois de pago.', rotulo: 'Anular' },
      executar: ({ registro, usuario, servicos }) => {
        try { validarAnulacao({ status: registro.status as EstadoReembolso }, String(registro.motivo_anulacao ?? '')); } catch (e) { falhaDe(e); }
        return servicos.registros.atualizar(usuario, 'quero_reembolsos', String(registro.id), {}, { porServico: true, definir: { status: 'ANULADO', anulado_por: usuario.id, anulado_em: new Date().toISOString() } });
      } },
  ],
});
