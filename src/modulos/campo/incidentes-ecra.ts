/** Regras puras do ecrã de Incidentes operacionais (o servidor valida as transições e a trava de regressão; isto só ordena e resume). */

export type IncidenteEcra = { id: string; titulo: string; modulo?: string | null; nivel_risco: string; status: string; num_reincidencias?: number | null; data_deteccao?: string | null };

export const ROTULO_RISCO: Record<string, string> = { CRITICO: 'Crítico', ALTO: 'Alto', MEDIO: 'Médio', BAIXO: 'Baixo' };
export const ROTULO_ESTADO_INCIDENTE: Record<string, string> = { ABERTO: 'Aberto', CORRIGIDO: 'Corrigido', CORRIGIDO_TRAVADO: 'Corrigido e travado', REINCIDENTE: 'Reincidente' };

const RISCO: Record<string, number> = { CRITICO: 0, ALTO: 1, MEDIO: 2, BAIXO: 3 };

/** Em aberto (aberto ou reincidente) é o que importa: primeiro, por risco e depois o mais recente; fechados no fim. */
export function emAberto(i: Pick<IncidenteEcra, 'status'>): boolean {
  return i.status === 'ABERTO' || i.status === 'REINCIDENTE';
}

export function ordenarIncidentes<T extends IncidenteEcra>(incidentes: readonly T[]): T[] {
  return [...incidentes].sort((a, b) =>
    Number(!emAberto(a)) - Number(!emAberto(b)) || (RISCO[a.nivel_risco] ?? 9) - (RISCO[b.nivel_risco] ?? 9) || (b.data_deteccao ?? '').localeCompare(a.data_deteccao ?? ''));
}

export function resumoDeIncidentes(incidentes: readonly IncidenteEcra[]): { abertos: number; criticos: number; reincidentes: number } {
  const abertos = incidentes.filter(emAberto);
  return {
    abertos: abertos.length,
    criticos: abertos.filter((i) => i.nivel_risco === 'CRITICO').length,
    reincidentes: incidentes.filter((i) => i.status === 'REINCIDENTE' || Number(i.num_reincidencias ?? 0) > 0).length,
  };
}
