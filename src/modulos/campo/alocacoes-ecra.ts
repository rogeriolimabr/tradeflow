/** Regras puras do ecrã de Alocações às ações (o servidor valida e decide o que se vê; isto só ordena e resume). */

export type AlocacaoEcra = { id: string; acao_id?: string | null; pessoa_tipo?: string | null; pessoa_nome?: string | null; status: string; principal?: boolean | null; data_inicio?: string | null; data_fim?: string | null; ponto_principal?: string | null; abandono?: boolean | null };

const PESO: Record<string, number> = { ATIVA: 0, RESERVA: 1, ENCERRADA: 2 };

/** Ativas primeiro, depois reservas, encerradas no fim; dentro do grupo, por nome. */
export function ordenarAlocacoes<T extends AlocacaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (PESO[a.status] ?? 3) - (PESO[b.status] ?? 3) || (a.pessoa_nome ?? '').localeCompare(b.pessoa_nome ?? '', 'pt'));
}

export function resumoDeAlocacoes(lista: readonly AlocacaoEcra[]): { ativas: number; reservas: number; encerradas: number; porAbandono: number } {
  return {
    ativas: lista.filter((a) => a.status === 'ATIVA').length,
    reservas: lista.filter((a) => a.status === 'RESERVA').length,
    encerradas: lista.filter((a) => a.status === 'ENCERRADA').length,
    porAbandono: lista.filter((a) => a.abandono === true).length,
  };
}

/** Uma linha por ação (a que tem mais ativas primeiro); `nomeDaAcao` traduz o id, sem nome fica o próprio id. */
export function alocacoesPorAcao(lista: readonly AlocacaoEcra[], nomeDaAcao: (id: string) => string | null | undefined = () => null) {
  const mapa = new Map<string, AlocacaoEcra[]>();
  for (const a of lista) { const id = String(a.acao_id ?? ''); mapa.set(id, [...(mapa.get(id) ?? []), a]); }
  return [...mapa.entries()]
    .map(([acaoId, itens]) => ({ acaoId, nome: nomeDaAcao(acaoId) || acaoId || 'Sem ação', itens: ordenarAlocacoes(itens), ativas: itens.filter((i) => i.status === 'ATIVA').length }))
    .sort((a, b) => b.ativas - a.ativas || a.nome.localeCompare(b.nome, 'pt'));
}
