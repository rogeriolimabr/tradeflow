// T55f — regras puras da reconciliação de anulações (réplica de reconciliarAnulacoesOlive do Base44).
// Só reclassifica CANCELADA → ANULADA as vendas cuja reversão já está no livro (evento CANCELAMENTO_VENDA, saldo ≤ 0).
// Não cria eventos, não mexe no stock nem em reembolsos; repetir não muda nada.
import { z } from 'zod';

export const PERFIS_RECONCILIACAO = ['admin', 'gestor'] as const;
export const MODOS_RECONCILIACAO = ['prever', 'executar'] as const;
export type ModoReconciliacao = (typeof MODOS_RECONCILIACAO)[number];

export class ErroReconciliacao extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export function podeReconciliar(perfil: string): void {
  if (!(PERFIS_RECONCILIACAO as readonly string[]).includes(perfil)) throw new ErroReconciliacao('Sem permissão para reconciliar anulações', 403);
}

// tipo-unknown: entrada vinda do corpo do pedido, validada logo a seguir
export function lerModoReconciliacao(valor: unknown): ModoReconciliacao {
  const modo = valor === undefined || valor === null || valor === '' ? 'prever' : valor;
  // tipo-unknown: comparação do valor recebido com a lista de modos
  if (!(MODOS_RECONCILIACAO as readonly unknown[]).includes(modo)) throw new ErroReconciliacao('Modo inválido (prever ou executar)', 400);
  return modo as ModoReconciliacao;
}

const vendaSchema = z.object({
  status: z.string(),
  eventos: z.array(z.object({ tipo: z.string(), valor: z.number() })).default([]),
});
export type EntradaVendaReconciliacao = z.input<typeof vendaSchema>;

export type ClasseVenda = 'reclassificar' | 'ja_anulada' | 'ignorar';

/**
 * `reclassificar` = CANCELADA com reversão registada (CANCELAMENTO_VENDA) e saldo ≤ 0;
 * `ja_anulada` = já ANULADA; `ignorar` = qualquer outra (confirmada, ou cancelada sem reversão no livro).
 */
export function classificarVenda(entrada: EntradaVendaReconciliacao): ClasseVenda {
  const v = vendaSchema.parse(entrada);
  if (v.status === 'ANULADA') return 'ja_anulada';
  if (v.status !== 'CANCELADA') return 'ignorar';
  const reversao = v.eventos.some((e) => e.tipo === 'CANCELAMENTO_VENDA');
  const saldo = Math.round(v.eventos.reduce((s, e) => s + e.valor, 0) * 100) / 100;
  return reversao && saldo <= 0 ? 'reclassificar' : 'ignorar';
}

const execucaoSchema = z.object({
  motivo: z.string().trim().min(5, 'Motivo obrigatório para reconciliar (mínimo 5 caracteres)').transform((m) => m.slice(0, 300)),
  request_id: z.string().regex(/^[A-Za-z0-9:_.-]{6,80}$/, 'request_id inválido (6 a 80 caracteres)'),
});

/** Executar: motivo ≥ 5 e request_id válido. */
// tipo-unknown: entrada vinda do corpo do pedido, validada logo a seguir
export function validarExecucaoReconciliacao(entrada: { modo: ModoReconciliacao; motivo: unknown; request_id: unknown }): { motivo: string; requestId: string } {
  if (entrada.modo === 'prever') throw new ErroReconciliacao('O modo prever não executa.', 400);
  const r = execucaoSchema.safeParse({ motivo: String(entrada.motivo ?? ''), request_id: String(entrada.request_id ?? '') });
  if (!r.success) throw new ErroReconciliacao(r.error.issues[0]?.message ?? 'Pedido inválido', 400);
  return { motivo: r.data.motivo, requestId: r.data.request_id };
}
