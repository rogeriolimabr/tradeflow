// Regras puras de prazo e SLA (réplica de base44/shared/prazos.ts e atribuirResponsavelPrazo do Base44).
export type StatusPrazo = 'NO_PRAZO' | 'PROXIMO_VENCIMENTO' | 'VENCIDO';

const HORA_MS = 3600 * 1000;
/** Fuso da operação em horas face a UTC (Luanda = +1); o Base44 usava Recife (-3). */
export const FUSO_HORAS = 1;

/** SLA em horas por prioridade (Base44, aprovado a 14/10/2026): crítica 4 h, alta 48 h, média 120 h, baixa 168 h; omissão 24 h. */
export function slaHoras(prioridade: string | null | undefined): number {
  switch (prioridade) {
    case 'CRITICA': return 4;
    case 'ALTA': return 48;
    case 'MEDIA': return 120;
    case 'BAIXA': return 168;
    default: return 24;
  }
}

/** Prazo de uma ocorrência: criação + SLA da prioridade. */
export const prazoOcorrencia = (agora: Date, prioridade: string | null | undefined): string =>
  new Date(agora.getTime() + slaHoras(prioridade) * HORA_MS).toISOString();

/** Prazo da execução a corrigir no check diário: hoje às 18:00; criado a partir das 16:00 → amanhã às 12:00 (hora local). */
export function prazoCheckDiario(agora: Date, fuso: number = FUSO_HORAS): string {
  const local = new Date(agora.getTime() + fuso * HORA_MS);
  const dia = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const [deslocamentoDia, hora] = local.getUTCHours() >= 16 ? [1, 12] : [0, 18];
  return new Date(dia + deslocamentoDia * 24 * HORA_MS + hora * HORA_MS - fuso * HORA_MS).toISOString();
}

/** Estado do prazo: vencido se já passou, próximo se faltam ≤ 24 h, senão no prazo; null sem prazo válido. */
export function statusPrazo(prazoIso: string | null | undefined, agora: Date): StatusPrazo | null {
  if (!prazoIso) return null;
  const p = Date.parse(prazoIso);
  if (!Number.isFinite(p)) return null;
  if (p < agora.getTime()) return 'VENCIDO';
  return p <= agora.getTime() + 24 * HORA_MS ? 'PROXIMO_VENCIMENTO' : 'NO_PRAZO';
}
