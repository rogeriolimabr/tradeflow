/** Regras puras do ecrã de Reconhecimentos entre colegas (o servidor valida e fixa quem deu, dia e hora; isto só ordena e resume). */

export type ReconhecimentoEcra = { id: string; de_nome?: string | null; para_nome?: string | null; de_colaborador_id?: string | null; para_colaborador_id?: string | null; selo_nome?: string | null; selo_codigo?: string | null; motivo?: string | null; dia?: string | null; data_hora?: string | null };

/** Mais recentes primeiro (data e hora do servidor). */
export function ordenarReconhecimentos<T extends ReconhecimentoEcra>(registos: readonly T[]): T[] {
  return [...registos].sort((a, b) => (b.data_hora ?? b.dia ?? '').localeCompare(a.data_hora ?? a.dia ?? ''));
}

/** Dados e recebidos pela pessoa ligada (sem ficha ligada, só o total) e quantos há no dia. */
export function resumoDeReconhecimentos(registos: readonly ReconhecimentoEcra[], colaboradorId: string | null | undefined, hoje: string) {
  const meu = colaboradorId || null;
  return {
    total: registos.length,
    hoje: registos.filter((r) => r.dia === hoje).length,
    dados: meu ? registos.filter((r) => r.de_colaborador_id === meu).length : 0,
    recebidos: meu ? registos.filter((r) => r.para_colaborador_id === meu).length : 0,
  };
}
