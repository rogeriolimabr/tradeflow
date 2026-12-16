/** Regras puras do ecrã da equipa das ações: só leitura; o custo previsto vem sempre do servidor. */

export type MembroAcaoEcra = { id: string; acao_id?: string | null; colaborador_id?: string | null; funcao?: string | null; data_inicio?: string | null; data_fim?: string | null; custo_total_previsto?: number | null };

/** Uma linha por ação (a de maior custo previsto primeiro); dentro dela, por função e início. */
export function equipaPorAcao<T extends MembroAcaoEcra>(lista: readonly T[], nomeDaAcao: (id: string) => string | null | undefined = () => null) {
  const mapa = new Map<string, T[]>();
  for (const m of lista) { const id = String(m.acao_id ?? ''); mapa.set(id, [...(mapa.get(id) ?? []), m]); }
  return [...mapa.entries()]
    .map(([acaoId, itens]) => ({
      acaoId,
      nome: nomeDaAcao(acaoId) || acaoId || 'Sem ação',
      itens: [...itens].sort((a, b) => (a.funcao ?? '').localeCompare(b.funcao ?? '', 'pt') || (a.data_inicio ?? '').localeCompare(b.data_inicio ?? '')),
      custo: itens.reduce((s, i) => s + Math.max(0, Number(i.custo_total_previsto ?? 0)), 0),
    }))
    .sort((a, b) => b.custo - a.custo || a.nome.localeCompare(b.nome, 'pt'));
}

export function resumoDeEquipaAcoes(lista: readonly MembroAcaoEcra[]): { membros: number; acoes: number; custoPrevisto: number } {
  return {
    membros: lista.length,
    acoes: new Set(lista.map((m) => String(m.acao_id ?? ''))).size,
    custoPrevisto: lista.reduce((s, m) => s + Math.max(0, Number(m.custo_total_previsto ?? 0)), 0),
  };
}
