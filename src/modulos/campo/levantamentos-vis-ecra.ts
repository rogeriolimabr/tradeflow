/** Regras puras do ecrã de Levantamentos de visibilidade (produto na prateleira por visita); o servidor decide quem vê. */

export type LevantamentoVisEcra = { id: string; nome_produto?: string | null; em_ruptura?: boolean | null; quantidade_prateleira?: number | null; preco_observado?: number | null; data_hora?: string | null };

/** Em ruptura primeiro; depois o mais recente. */
export function ordenarLevantamentosVis<T extends LevantamentoVisEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (a.em_ruptura === true ? 0 : 1) - (b.em_ruptura === true ? 0 : 1) || (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export function resumoDeLevantamentosVis(lista: readonly LevantamentoVisEcra[]): { total: number; emRuptura: number; comPreco: number } {
  return {
    total: lista.length,
    emRuptura: lista.filter((l) => l.em_ruptura === true).length,
    comPreco: lista.filter((l) => l.preco_observado != null && l.preco_observado > 0).length,
  };
}
