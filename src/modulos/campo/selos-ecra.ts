/** Regras puras do ecrã de Selos de conquista (o servidor fixa nome, pontos e estado; a supervisão decide uma só vez; isto só ordena e resume). */

export type SeloEcra = { id: string; selo_nome?: string | null; selo_codigo?: string | null; escopo?: string | null; referencia_nome?: string | null; acao_nome?: string | null; periodo_key?: string | null; pontos?: number | null; estado?: string | null; prova_descricao?: string | null };

export const ROTULO_SELO: Record<string, string> = { PENDENTE: 'Por decidir', APROVADO: 'Aprovado', RECUSADO: 'Recusado' };

/** Por decidir primeiro, depois aprovados e recusados; dentro do mesmo estado, o dia mais recente. */
export function ordenarSelos<T extends SeloEcra>(registos: readonly T[]): T[] {
  const peso: Record<string, number> = { PENDENTE: 0, APROVADO: 1, RECUSADO: 2 };
  return [...registos].sort((a, b) => (peso[a.estado ?? 'APROVADO'] ?? 1) - (peso[b.estado ?? 'APROVADO'] ?? 1) || (b.periodo_key ?? '').localeCompare(a.periodo_key ?? ''));
}

/** Só os aprovados contam pontos. */
export function resumoDeSelos(registos: readonly SeloEcra[]): { porDecidir: number; aprovados: number; recusados: number; pontos: number } {
  const aprovados = registos.filter((s) => (s.estado ?? 'APROVADO') === 'APROVADO');
  return {
    porDecidir: registos.filter((s) => s.estado === 'PENDENTE').length,
    aprovados: aprovados.length,
    recusados: registos.filter((s) => s.estado === 'RECUSADO').length,
    pontos: aprovados.reduce((s, x) => s + (Number(x.pontos) || 0), 0),
  };
}
