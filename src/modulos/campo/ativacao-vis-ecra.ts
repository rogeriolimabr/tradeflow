/** Regras puras do ecrã da ativação da Visibilidade PDV (o servidor garante uma por empresa; isto só resume). */

export type AtivacaoVisEcra = { id: string; ativo?: boolean | number | null; produtos_stock_ativo?: boolean | number | null; ativado_em?: string | null; desativado_em?: string | null };

const ligado = (v: boolean | number | null | undefined): boolean => v === true || v === 1;

export function estadoDaAtivacao(a: AtivacaoVisEcra): 'ATIVA' | 'DESLIGADA' {
  return ligado(a.ativo) ? 'ATIVA' : 'DESLIGADA';
}

/** Ativas primeiro; depois a mudança mais recente à frente. */
export function ordenarAtivacoes<T extends AtivacaoVisEcra>(lista: readonly T[]): T[] {
  const quando = (a: AtivacaoVisEcra) => (ligado(a.ativo) ? a.ativado_em : a.desativado_em) ?? '';
  return [...lista].sort((a, b) => Number(!ligado(a.ativo)) - Number(!ligado(b.ativo)) || quando(b).localeCompare(quando(a)));
}

export function resumoDeAtivacoes(lista: readonly AtivacaoVisEcra[]): { total: number; ativas: number; comPainelStock: number } {
  return { total: lista.length, ativas: lista.filter((a) => ligado(a.ativo)).length, comPainelStock: lista.filter((a) => ligado(a.ativo) && ligado(a.produtos_stock_ativo)).length };
}
