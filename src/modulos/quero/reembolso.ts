// T54b — regras puras do reembolso ao cliente (réplica de reembolsoOlive do Base44). Valores em Kz inteiros.
// Ciclo: SOLICITADO → AUTORIZADO → CONFIRMADO; SOLICITADO/AUTORIZADO → ANULADO. Quem solicita não autoriza.
import { z } from 'zod';

export const ESTADOS_REEMBOLSO = ['SOLICITADO', 'AUTORIZADO', 'CONFIRMADO', 'ANULADO'] as const;
export type EstadoReembolso = (typeof ESTADOS_REEMBOLSO)[number];
export const PEDIDO_SEM_REEMBOLSO = ['RASCUNHO', 'REJEITADO'] as const;
const KZ_MAX = 100000000000;

const reembolsoSchema = z.object({
  id: z.string().optional(),
  valor: z.number().int().min(0).max(KZ_MAX),
  status: z.enum(ESTADOS_REEMBOLSO),
});
export type ReembolsoRegisto = z.infer<typeof reembolsoSchema>;

export class ErroReembolso extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export interface SaldoReembolso { recebido: number; saldoVenda: number; devido: number; outros: number; disponivel: number }

/** devido = recebido validado − saldo actual da venda (nunca < 0); disponível = devido − reembolsos não anulados (menos o excluído). */
export function saldoReembolso(recebidoValidado: number, saldoVenda: number, reembolsos: readonly ReembolsoRegisto[], excluirId?: string): SaldoReembolso {
  const lista = reembolsos.map((r) => reembolsoSchema.parse(r));
  const outros = lista.filter((r) => r.status !== 'ANULADO' && (excluirId === undefined || r.id !== excluirId)).reduce((s, r) => s + r.valor, 0);
  const devido = Math.max(0, recebidoValidado - saldoVenda);
  return { recebido: recebidoValidado, saldoVenda, devido, outros, disponivel: Math.max(0, devido - outros) };
}

/** Pedido novo: valor Kz inteiro ≥ 1, motivo ≥ 5, pedido fora de rascunho/rejeitado, nunca acima do disponível (409). */
export function validarSolicitacao(entrada: { valor: number; motivo: string; estadoPedido: string }, saldo: SaldoReembolso): { valor: number; motivo: string } {
  const motivo = entrada.motivo.trim();
  if (motivo.length < 5) throw new ErroReembolso('Motivo obrigatório para o reembolso (mínimo 5 caracteres).', 400);
  if (!Number.isInteger(entrada.valor) || entrada.valor < 1 || entrada.valor > KZ_MAX) throw new ErroReembolso('Valor do reembolso inválido.', 400);
  if ((PEDIDO_SEM_REEMBOLSO as readonly string[]).includes(entrada.estadoPedido)) throw new ErroReembolso('Pedido não permite reembolso no estado actual.', 409);
  if (entrada.valor > saldo.disponivel) throw new ErroReembolso('Reembolso recusado: excede o saldo devido ao cliente.', 409);
  return { valor: entrada.valor, motivo };
}

/** Selo dos dados essenciais: valor, cliente, pedido e referência (destino). Alterá-los depois de autorizar invalida a autorização. */
export function seloReembolso(r: { valor: number; cliente_id?: string; pedido_id?: string; referencia?: string }): string {
  return [r.valor, r.cliente_id ?? '', r.pedido_id ?? '', (r.referencia ?? '').trim().toUpperCase()].join('|');
}

/** Autorizar: só SOLICITADO, por utilizador ativo e DIFERENTE de quem solicitou (vale também para administrador). */
export function podeAutorizar(r: { status: EstadoReembolso; solicitado_por?: string }, autorizador: { id: string; ativo: boolean }): void {
  if (r.status !== 'SOLICITADO') throw new ErroReembolso(`Reembolso não está solicitado (estado actual: ${r.status}).`, 409);
  if (!r.solicitado_por) throw new ErroReembolso('Reembolso sem solicitante registado: não é possível autorizar.', 409);
  if (r.solicitado_por === autorizador.id) throw new ErroReembolso('Separação de funções: quem solicita o reembolso não pode autorizar o próprio pedido.', 409);
  if (!autorizador.ativo) throw new ErroReembolso('O autorizador não está ativo.', 403);
}

/**
 * Confirmar: só AUTORIZADO, com data da transferência e comprovativo; o selo e a referência têm de coincidir com o autorizado
 * (senão volta a SOLICITADO, 409) e o valor tem de continuar coberto pelo disponível (calculado sem este reembolso).
 */
export function validarConfirmacao(
  r: { status: EstadoReembolso; valor: number; cliente_id?: string; pedido_id?: string; referencia?: string; autorizacao_selo?: string },
  entrada: { data_pagamento?: string; comprovativo?: string; referencia?: string },
  saldoSemEste: SaldoReembolso,
): { resultado: 'confirmar' | 'invalidar'; motivo?: string } {
  if (!entrada.data_pagamento) throw new ErroReembolso('Data da transferência obrigatória para confirmar.', 400);
  if (!(entrada.comprovativo ?? '').trim()) throw new ErroReembolso('Comprovativo da transferência obrigatório para confirmar.', 400);
  if (r.status !== 'AUTORIZADO') throw new ErroReembolso(`Reembolso não está autorizado (estado actual: ${r.status}).`, 409);
  if (r.autorizacao_selo && r.autorizacao_selo !== seloReembolso(r)) return { resultado: 'invalidar', motivo: 'valor, beneficiário ou destino alterados depois da autorização' };
  const indicada = (entrada.referencia ?? '').trim();
  const autorizada = (r.referencia ?? '').trim();
  if (indicada && autorizada && indicada.toUpperCase() !== autorizada.toUpperCase()) return { resultado: 'invalidar', motivo: `destino alterado depois da autorização (${autorizada} → ${indicada})` };
  if (r.valor > saldoSemEste.disponivel) throw new ErroReembolso('Reembolso não confirmado: o saldo devido ao cliente já não cobre este valor.', 409);
  return { resultado: 'confirmar' };
}

/** Anular: motivo ≥ 5; só antes de pagar (confirmado não se anula aqui). */
export function validarAnulacao(r: { status: EstadoReembolso }, motivo: string): string {
  const m = motivo.trim();
  if (m.length < 5) throw new ErroReembolso('Motivo obrigatório para anular o reembolso (mínimo 5 caracteres).', 400);
  if (r.status === 'CONFIRMADO') throw new ErroReembolso('Reembolso já confirmado: a reversão de dinheiro pago é operação própria.', 409);
  if (r.status === 'ANULADO') throw new ErroReembolso('Reembolso já anulado.', 409);
  return m;
}
