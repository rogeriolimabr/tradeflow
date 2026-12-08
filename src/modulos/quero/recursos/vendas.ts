import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { totalPedido } from '../regras.js';

const KZ_MAX = 100000000000;
/** Pedidos que já podem ter venda (confirmados; o rascunho, o enviado e o cancelado não vendem). */
export const PEDIDO_COM_VENDA = ['CONFIRMADO', 'EM_ENTREGA', 'PARCIAL', 'ENTREGUE'] as const;
/** Entregas ainda por concluir: bloqueiam o cancelamento da venda (cancelarVendaOlive). */
export const ENTREGA_ABERTA = ['PLANEADA', 'EM_ROTA'] as const;
/** Entregas que já levaram mercadoria ao cliente. */
export const ENTREGA_FEITA = ['ENTREGUE', 'PARCIAL'] as const;

/** Mês civil em hora de Luanda (UTC+1), AAAA-MM — o resultado de cada mês vem dos eventos desse mês. */
export const mesLuanda = (iso: string): string => new Date(new Date(iso).getTime() + 3600000).toISOString().slice(0, 7);

// tipo-unknown: registos lidos da base, de qualquer tipo
interface EventoRegisto { tipo?: unknown; valor?: unknown; [campo: string]: unknown }
// tipo-unknown: valor de campo, de qualquer tipo
const num = (v: unknown): number => Number(v) || 0;

/** Saldo reconhecido ainda de pé: soma dos eventos com sinal (reconhecimento positivo, cancelamento/devolução negativos). */
export function saldoEventos(eventos: readonly EventoRegisto[]): number {
  return Math.round(eventos.reduce((s, e) => s + num(e.valor), 0) * 100) / 100;
}

/** Evento financeiro de uma venda: só o servidor escreve, nunca se altera nem se apaga (livro de eventos datados). */
export const queroEventosVenda = definirRecurso({
  nome: 'quero_eventos_venda',
  rotulo: 'Eventos de venda',
  singular: 'Evento de venda',
  icone: 'carrinho',
  campoTitulo: 'tipo',
  ordemPadrao: '-data_hora',
  descricao: 'Livro de eventos das vendas (reconhecimento e cancelamento), em Kz, com mês de Luanda.',
  campos: [
    { nome: 'venda_id', rotulo: 'Venda', tipo: 'texto', max: 80, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('RECONHECIMENTO', 'Reconhecimento', 'verde'), op('DEVOLUCAO_RECEBIDA', 'Devolução recebida', 'amarelo'), op('CANCELAMENTO_VENDA', 'Cancelamento da venda', 'vermelho')], somenteLeitura: true, lista: true, filtro: true },
    { nome: 'valor', rotulo: 'Valor (Kz, com sinal)', tipo: 'inteiro', min: -KZ_MAX, max: KZ_MAX, somenteLeitura: true, lista: true },
    { nome: 'mes', rotulo: 'Mês (Luanda)', tipo: 'texto', somenteLeitura: true, max: 7, lista: true, filtro: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', somenteLeitura: true, max: 300 },
    { nome: 'request_id', rotulo: 'Identificador do evento', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
  ],
  unicos: [['request_id']],
  regras: {
    antesDeGravar({ atual, falhar }) { if (atual) falhar(409, 'Evento de venda registado: não se altera.'); },
    antesDeArquivar({ falhar }) { falhar(422, 'Evento de venda não se apaga nem arquiva.'); },
  },
});

/**
 * Venda (réplica de Venda/EventoVenda, confirmarVendaOlive e cancelarVendaOlive do Base44). Só gestão cria e cancela.
 * O valor vem do pedido (nunca digitado); o documento original é preservado e o cancelamento é um evento datado.
 */
export const queroVendas = definirRecurso({
  nome: 'quero_vendas',
  rotulo: 'Vendas',
  singular: 'Venda',
  icone: 'carrinho',
  campoTitulo: 'numero',
  ordemPadrao: '-numero',
  descricao: 'Vendas confirmadas a partir dos pedidos, em Kz inteiros; o cancelamento reverte o valor por evento.',
  campos: [
    { nome: 'numero', rotulo: 'Número', tipo: 'texto', somenteLeitura: true, max: 20, lista: true, busca: true },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (do pedido)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 200, lista: true },
    { nome: 'vendedor_id', rotulo: 'Vendedor (do pedido)', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'data', rotulo: 'Data da venda', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'valor_reconhecido', rotulo: 'Valor reconhecido (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, somenteLeitura: true, lista: true },
    { nome: 'valor_cancelado', rotulo: 'Valor cancelado (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, somenteLeitura: true },
    { nome: 'valor_liquido', rotulo: 'Valor líquido (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('CONFIRMADA', 'Confirmada', 'verde'), op('CANCELADA', 'Cancelada', 'vermelho'), op('ANULADA', 'Anulada', 'roxo')], somenteLeitura: true, padrao: 'CONFIRMADA', lista: true, filtro: true },
    { nome: 'motivo_cancelamento', rotulo: 'Motivo do cancelamento', tipo: 'texto', max: 300, ajuda: 'Obrigatório (mínimo 5 caracteres) para cancelar; grave antes.' },
    { nome: 'cancelada_em', rotulo: 'Cancelada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'cancelada_por', rotulo: 'Cancelada por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'mercadoria_por_receber', rotulo: 'Mercadoria por receber', tipo: 'booleano', somenteLeitura: true, padrao: false },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  distribuicoes: [{ titulo: 'Vendas por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_receber', rotulo: 'Mercadoria por receber', teste: (r) => r.mercadoria_por_receber === true }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if ('pedido_id' in valores && valores.pedido_id !== atual.pedido_id) erros.pedido_id = 'A venda não muda de pedido.';
        if (atual.status !== 'CONFIRMADA') {
          if ('motivo_cancelamento' in valores && (valores.motivo_cancelamento ?? null) !== (atual.motivo_cancelamento ?? null)) erros.motivo_cancelamento = 'Venda já não confirmada: nada muda.';
        }
        return;
      }
      const pedido = vazio(final.pedido_id) ? null : servicos.store.obter('quero_pedidos', String(final.pedido_id));
      if (!pedido) { erros.pedido_id = erros.pedido_id ?? 'Pedido não encontrado.'; return; }
      if (!(PEDIDO_COM_VENDA as readonly string[]).includes(String(pedido.status))) falhar(409, 'Só um pedido confirmado gera venda.');
      if (servicos.store.todos('quero_vendas').some((v) => v.pedido_id === pedido.id && v.status === 'CONFIRMADA' && !v.arquivado)) falhar(409, 'Este pedido já tem uma venda confirmada.');
      const itens = servicos.store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedido.id && !i.arquivado);
      const total = totalPedido(itens);
      if (total === null) return falhar(409, 'O pedido ainda não tem total calculável: não gera venda.');
      const cliente = vazio(pedido.cliente_id) ? null : servicos.store.obter('crm_clientes', String(pedido.cliente_id));
      const agora = new Date().toISOString();
      const kzInt = Math.round(total);
      fixar('cliente_id', String(pedido.cliente_id ?? ''));
      fixar('cliente_nome', String(cliente?.nome ?? ''));
      fixar('vendedor_id', String(pedido.vendedor_id ?? usuario.id ?? ''));
      fixar('data', agora);
      fixar('valor_reconhecido', kzInt);
      fixar('valor_cancelado', 0);
      fixar('valor_liquido', kzInt);
      fixar('status', 'CONFIRMADA');
      fixar('motivo_cancelamento', null);
      fixar('mercadoria_por_receber', false);
      const empresa = pedido.empresa_id ?? usuario.empresa_id ?? null;
      const maior = servicos.store.todos('quero_vendas').filter((v) => v.empresa_id === empresa).reduce((a, v) => Math.max(a, Number(String(v.numero).slice(3)) || 0), 0);
      fixar('numero', `VD-${String(maior + 1).padStart(6, '0')}`);
    },
    aoCriar({ registro, usuario, servicos }) {
      servicos.registros.criar(usuario, 'quero_eventos_venda', { empresa_id: registro.empresa_id }, { porServico: true, definir: {
        venda_id: registro.id, pedido_id: registro.pedido_id, tipo: 'RECONHECIMENTO', valor: registro.valor_reconhecido,
        mes: mesLuanda(String(registro.data)), data_hora: registro.data, responsavel_id: usuario.id, motivo: 'Venda confirmada', request_id: `REC:${registro.id}`,
      } });
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma venda não se arquiva: cancela-se (o documento fica preservado).'); },
  },
  acoes: [
    { chave: 'cancelar', rotulo: 'Cancelar venda', icone: 'alerta', permissao: 'editar', visivel: (r) => r.status === 'CONFIRMADA' && !vazio(r.motivo_cancelamento) && String(r.motivo_cancelamento).trim().length >= 5,
      confirmar: { titulo: 'Cancelar a venda?', texto: 'O valor reconhecido é revertido por um evento datado; o documento original fica preservado e o stock não é reposto.', rotulo: 'Cancelar venda' },
      executar: ({ registro, usuario, servicos }) => {
        const falha = (status: number, msg: string) => { throw Object.assign(new Error(msg), { status }); };
        const motivo = String(registro.motivo_cancelamento ?? '').trim();
        if (motivo.length < 5) falha(422, 'Motivo obrigatório para cancelar a venda (mínimo 5 caracteres).');
        if (registro.status !== 'CONFIRMADA') falha(409, `Esta venda já não está confirmada (estado atual: ${String(registro.status)}). Nada a cancelar.`);
        const pedidoId = String(registro.pedido_id);
        const entregas = servicos.store.todos('kubuka_entregas').filter((e) => e.pedido_id === pedidoId && !e.arquivado);
        const abertas = entregas.filter((e) => (ENTREGA_ABERTA as readonly string[]).includes(String(e.status)));
        if (abertas.length) falha(409, `Existe entrega por concluir (${abertas.map((e) => `${String(e.numero ?? e.id)}: ${String(e.status)}`).join(', ')}). Conclua ou cancele a entrega antes de cancelar a venda.`);
        const porEstornar = servicos.store.todos('quero_pagamentos').filter((p) => p.pedido_id === pedidoId && !p.arquivado && p.status !== 'ESTORNADO');
        if (porEstornar.length) {
          const recebido = porEstornar.filter((p) => p.status === 'VALIDADO').reduce((s, p) => s + num(p.valor), 0);
          const porValidar = porEstornar.filter((p) => p.status === 'REGISTADO').reduce((s, p) => s + num(p.valor), 0);
          falha(409, `Cancelamento recusado e nada foi alterado: a venda tem ${porEstornar.length} pagamento(s) por estornar (recebido validado ${recebido} Kz, por validar ${porValidar} Kz). Estorne primeiro.`);
        }
        const eventos = servicos.store.todos('quero_eventos_venda').filter((e) => e.venda_id === registro.id);
        const saldo = saldoEventos(eventos);
        if (saldo <= 0) falha(409, 'A venda não tem saldo reconhecido para reverter. Nada a alterar.');
        const agora = new Date().toISOString();
        const porReceber = entregas.some((e) => (ENTREGA_FEITA as readonly string[]).includes(String(e.status)));
        servicos.registros.criar(usuario, 'quero_eventos_venda', { empresa_id: registro.empresa_id }, { porServico: true, definir: {
          venda_id: registro.id, pedido_id: registro.pedido_id, tipo: 'CANCELAMENTO_VENDA', valor: -Math.round(saldo),
          mes: mesLuanda(agora), data_hora: agora, responsavel_id: usuario.id, motivo: `Cancelamento de venda: ${motivo.slice(0, 200)}`, request_id: `CANC:${String(registro.id)}`,
        } });
        const pedido = servicos.store.obter('quero_pedidos', pedidoId);
        if (pedido && !porReceber && pedido.status !== 'CANCELADO') {
          servicos.registros.atualizar(usuario, 'quero_pedidos', pedidoId, {}, { porServico: true, definir: { status: 'CANCELADO', cancelado_em: agora, motivo_cancelamento: motivo } });
        }
        return servicos.registros.atualizar(usuario, 'quero_vendas', String(registro.id), {}, { porServico: true, definir: {
          status: 'CANCELADA', cancelada_em: agora, cancelada_por: usuario.id, valor_cancelado: Math.round(saldo), valor_liquido: 0, mercadoria_por_receber: porReceber,
        } });
      } },
  ],
});
