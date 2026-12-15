/** Regras puras do ecrã de Falhas de stock (o servidor fixa protocolo, hora e autor; a gestão resolve; isto só ordena e resume). */

export type FalhaEcra = { id: string; protocolo_codigo?: string | null; produto?: string | null; etapa?: string | null; motivo?: string | null; tentativas?: number | null; status_sincronizacao?: string | null; resolvido?: boolean | null; usuario_nome?: string | null; data_hora?: string | null };

export const ROTULO_SINCRONIZACAO: Record<string, string> = { PENDENTE: 'Pendente', SINCRONIZADO: 'Sincronizado', FALHA_PERMANENTE: 'Falha permanente' };

/** Por resolver: ainda não resolvida (falha permanente continua por resolver). */
export function porResolver(f: Pick<FalhaEcra, 'resolvido'>): boolean {
  return !f.resolvido;
}

/** Por resolver primeiro, falhas permanentes antes das pendentes, e o mais recente primeiro. */
export function ordenarFalhas<T extends FalhaEcra>(falhas: readonly T[]): T[] {
  const peso = (f: T) => (f.resolvido ? 2 : f.status_sincronizacao === 'FALHA_PERMANENTE' ? 0 : 1);
  return [...falhas].sort((a, b) => peso(a) - peso(b) || (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export function resumoDeFalhas(falhas: readonly FalhaEcra[]): { porResolver: number; permanentes: number; resolvidas: number } {
  const abertas = falhas.filter(porResolver);
  return { porResolver: abertas.length, permanentes: abertas.filter((f) => f.status_sincronizacao === 'FALHA_PERMANENTE').length, resolvidas: falhas.length - abertas.length };
}
