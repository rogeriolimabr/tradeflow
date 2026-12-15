/** Regras puras do ecrã de Aplicações de material (visibilidade): o servidor decide quem vê e valida; isto só ordena e resume. */

export type AplicacaoVisEcra = { id: string; tipo?: string | null; quantidade?: number | null; foto_antes?: string | null; foto_depois?: string | null; data_hora?: string | null };

/** Mais recente primeiro. */
export function ordenarAplicacoesVis<T extends AplicacaoVisEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export function resumoDeAplicacoesVis(lista: readonly AplicacaoVisEcra[]): { total: number; unidades: number; semFotoDepois: number } {
  return {
    total: lista.length,
    unidades: lista.reduce((s, a) => s + (a.quantidade ?? 0), 0),
    semFotoDepois: lista.filter((a) => !a.foto_depois).length,
  };
}
