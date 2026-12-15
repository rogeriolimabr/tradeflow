/** Regras puras do ecrã de Indicações de treinamento (quem indicou, a quem e se já foi visto). */

export type IndicacaoTreinamentoEcra = { id: string; email?: string | null; treinamento_titulo?: string | null; indicado_por_nome?: string | null; motivo?: string | null; visto?: boolean | null; data_hora?: string | null };

/** Por ver primeiro; dentro do estado, a mais recente à frente. */
export function ordenarIndicacoes<T extends IndicacaoTreinamentoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(a.visto === true) - Number(b.visto === true) || (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export function resumoDeIndicacoes(lista: readonly IndicacaoTreinamentoEcra[]): { total: number; porVer: number; vistas: number } {
  const vistas = lista.filter((i) => i.visto === true).length;
  return { total: lista.length, porVer: lista.length - vistas, vistas };
}
