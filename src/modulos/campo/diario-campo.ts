// Regras puras do diário do dia (réplica de RegistroDiarioCampo / diarioCampo do Base44). Não lê nem grava nada.
import { erroHoraCheckout } from './presenca-acao.ts';

export const CATEGORIAS_RESPOSTA = ['atividades', 'progresso', 'dificuldades', 'sugestoes', 'livre'] as const;
export type EstadoDiario = 'RASCUNHO' | 'FINALIZADO' | 'SEM_CHECKOUT' | 'FECHADO_AUTO';
export type RespostaDiario = { id: number; pergunta: string; categoria: string; resposta: string };

const corta = (v: unknown, n: number): string => (typeof v === 'string' ? v.trim().slice(0, n) : ''); // tipo-unknown: entrada do cliente, validada aqui

/** Respostas do check-out: até 20, texto aparado (pergunta 500, categoria 40, resposta 2000), como safeText do Base44. */
export function normalizarRespostas(bruto: unknown): RespostaDiario[] { // tipo-unknown: entrada do cliente, validada aqui
  if (!Array.isArray(bruto)) return [];
  return bruto.slice(0, 20).map((r) => {
    const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>; // tipo-unknown: entrada do cliente, validada aqui
    return { id: Number(o.id) || 0, pergunta: corta(o.pergunta, 500), categoria: corta(o.categoria, 40), resposta: corta(o.resposta, 2000) };
  });
}

/** Conquistas, dificuldades e sugestões saem da resposta da categoria respetiva (progresso, dificuldades, sugestoes). */
export function resumoDasRespostas(respostas: RespostaDiario[]): { conquistas: string; dificuldades: string; sugestoes: string } {
  const de = (c: string) => respostas.find((r) => r.categoria === c)?.resposta ?? '';
  return { conquistas: de('progresso'), dificuldades: de('dificuldades'), sugestoes: de('sugestoes') };
}

/** Rascunho de dia anterior com check-in e sem check-out passa a SEM_CHECKOUT (não ocupa o ecrã do dia). */
export function ficaSemCheckout(r: Record<string, unknown>, hoje: string): boolean { // tipo-unknown: entrada do cliente, validada aqui
  return r.status === 'RASCUNHO' && !!r.checkin_em && !r.checkout_em && String(r.data ?? '') !== hoje;
}

/** Finalizar o dia (checkout_diario): tem check-in, hora não anterior, só o dia de hoje; já finalizado é idempotente. */
export function erroFinalizarDia(o: { checkinEm: string | null | undefined; checkoutEm: string | null | undefined; data: string; hoje: string; agora: string }): { status: number; erro: string } | null {
  if (!o.checkinEm) return { status: 409, erro: 'Faça o check-in antes de finalizar o dia.' };
  const h = erroHoraCheckout(o.checkinEm, o.checkoutEm || o.agora);
  if (h) return { status: 409, erro: h };
  if (o.checkoutEm) return null;
  if (o.data !== o.hoje) return { status: 409, erro: 'Só é possível finalizar o registo do dia atual.' };
  return null;
}
