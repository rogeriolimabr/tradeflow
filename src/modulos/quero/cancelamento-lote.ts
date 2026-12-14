// T55e — regras puras do cancelamento em lote de vendas confirmadas (réplica de cancelarVendasLoteOlive do Base44).
// Só classifica candidatos e valida a entrada; cada anulação é feita pelo serviço quero.anularPedido (uma transação por pedido).
import { z } from 'zod';

export const MODOS_LOTE = ['prever', 'lote', 'selecao'] as const;
export type ModoLote = (typeof MODOS_LOTE)[number];
/** Só a administração e a gestão cancelam em lote. */
export const PERFIS_LOTE = ['admin', 'gestor'] as const;
/** Pedidos entregues (FATURADO/PARCIAL no Base44). */
export const PEDIDOS_ENTREGUES = ['ENTREGUE', 'PARCIAL'] as const;
/** Entregas já fechadas: só estas deixam o pedido entrar no lote. */
export const ENTREGAS_FECHADAS = ['ENTREGUE', 'ENCERRADA', 'RECUSADA', 'CANCELADA'] as const;
export const LIMITE_PADRAO = 6;
export const LIMITE_MAXIMO = 20;

export class ErroLote extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export function podeCancelarEmLote(perfil: string): void {
  if (!(PERFIS_LOTE as readonly string[]).includes(perfil)) throw new ErroLote('Sem permissão para cancelamento em lote', 403);
}

// tipo-unknown: entrada vinda do corpo do pedido, validada logo a seguir
export function lerModo(valor: unknown): ModoLote {
  const modo = valor === undefined || valor === null || valor === '' ? 'prever' : valor;
// tipo-unknown: entrada vinda do corpo do pedido, validada logo a seguir
  if (!(MODOS_LOTE as readonly unknown[]).includes(modo)) throw new ErroLote('Modo inválido (prever, lote ou selecao)', 400);
  return modo as ModoLote;
}

const candidatoSchema = z.object({
  pedido_status: z.string(),
  entregas: z.array(z.object({ status: z.string(), devolucao_pendente: z.boolean().optional() })).default([]),
  pagamentos: z.array(z.object({ status: z.string() })).default([]),
  reservas_ativas: z.boolean().optional(),
});
export type EntradaCandidato = z.input<typeof candidatoSchema>;

/**
 * `null` = o pedido nem é candidato (não entregue, sem entregas, entrega por concluir ou devolução pendente);
 * texto = candidato bloqueado (pagamentos por estornar); `''` = elegível.
 */
export function classificarCandidato(entrada: EntradaCandidato): string | null {
  const e = candidatoSchema.parse(entrada);
  if (!(PEDIDOS_ENTREGUES as readonly string[]).includes(e.pedido_status)) return null;
  if (!e.entregas.length) return null;
  if (e.entregas.some((x) => !(ENTREGAS_FECHADAS as readonly string[]).includes(x.status))) return null;
  if (e.entregas.some((x) => x.devolucao_pendente === true)) return null;
  const porEstornar = e.pagamentos.filter((p) => p.status !== 'ESTORNADO');
  if (e.reservas_ativas === true) return RESERVA_ATIVA; // como no Base44, a reserva ativa prevalece sobre os pagamentos
  return porEstornar.length ? `Pagamentos por estornar: ${porEstornar.length}` : '';
}

export const RESERVA_ATIVA = 'Reserva de stock ativa';

/** Reserva ativa = por produto, RESERVA menos RESERVA_LIBERACAO do pedido > 0 (cancelarVendasLoteOlive). */
export function temReservaAtiva(movimentos: { produto_id: string; tipo: string; quantidade: number }[]): boolean {
  const saldo = new Map<string, number>();
  for (const m of movimentos) {
    const q = Number(m.quantidade) || 0;
    const delta = m.tipo === 'RESERVA' ? q : m.tipo === 'RESERVA_LIBERACAO' ? -q : 0;
    saldo.set(m.produto_id, (saldo.get(m.produto_id) ?? 0) + delta);
  }
  return [...saldo.values()].some((n) => n > 0);
}

const execucaoSchema = z.object({
  modo: z.enum(['lote', 'selecao']),
  motivo: z.string().trim().min(5, 'Motivo obrigatório para cancelamento em lote (mínimo 5 caracteres)').transform((m) => m.slice(0, 300)),
  request_id: z.string().regex(/^[A-Za-z0-9:_.-]{6,80}$/, 'request_id inválido (6 a 80 caracteres)'),
  pedido_ids: z.array(z.string().min(1)).default([]),
  limite: z.number().optional(),
});

/** Executar (lote ou seleção): motivo ≥ 5, request_id base estável, limite 1–20 (omissão 6), seleção exige pedido_ids. */
// tipo-unknown: entrada vinda do corpo do pedido, validada logo a seguir
export function validarExecucaoLote(entrada: { modo: ModoLote; motivo: unknown; request_id: unknown; pedido_ids?: unknown; limite?: unknown }): { modo: 'lote' | 'selecao'; motivo: string; requestId: string; pedidoIds: string[]; limite: number } {
  if (entrada.modo === 'prever') throw new ErroLote('O modo prever não executa.', 400);
  const ids = Array.isArray(entrada.pedido_ids) ? entrada.pedido_ids.map((x) => String(x)).filter(Boolean) : [];
  if (entrada.modo === 'selecao' && !ids.length) throw new ErroLote('pedido_ids obrigatório no modo selecao', 400);
  const r = execucaoSchema.safeParse({ modo: entrada.modo, motivo: String(entrada.motivo ?? ''), request_id: String(entrada.request_id ?? ''), pedido_ids: ids });
  if (!r.success) throw new ErroLote(r.error.issues[0]?.message ?? 'Pedido inválido', 400);
  const n = Number(entrada.limite);
  const limite = Math.min(Math.max(Number.isFinite(n) && n > 0 ? Math.trunc(n) : LIMITE_PADRAO, 1), LIMITE_MAXIMO);
  return { modo: r.data.modo, motivo: r.data.motivo, requestId: r.data.request_id, pedidoIds: r.data.pedido_ids, limite };
}
