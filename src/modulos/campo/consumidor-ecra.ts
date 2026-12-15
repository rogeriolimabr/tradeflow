/** Regras puras do ecrã das pesquisas do consumidor (o servidor valida e fixa tudo; isto só ordena, conta e resume). */

export type PesquisaConsumidorEcra = { id: string; acao_nome?: string | null; colaborador_nome?: string | null; loja?: string | null; consumidor_nome?: string | null; consumidor_idade?: number | null; genero?: string | null; data?: string | null; respostas_json?: string | null };

/** Mais recente primeiro, depois o nome do consumidor. */
export function ordenarPesquisasConsumidor<T extends PesquisaConsumidorEcra>(pesquisas: readonly T[]): T[] {
  return [...pesquisas].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || (a.consumidor_nome ?? '').localeCompare(b.consumidor_nome ?? '', 'pt'));
}

/** Quantas respostas traz a pesquisa (JSON inválido ou vazio = 0, nunca rebenta o ecrã). */
export function contarRespostas(json: string | null | undefined): number {
  if (!json) return 0;
  try {
    const v: unknown = JSON.parse(json); // tipo-unknown: JSON vindo da lista, validado a seguir
    return Array.isArray(v) ? v.length : 0;
  } catch { return 0; }
}

/** Total, idade média (inteira, só idades 1–120) e número de pesquisas por ação. */
export function resumoDeConsumidor(pesquisas: readonly PesquisaConsumidorEcra[]): { total: number; idadeMedia: number | null; porAcao: { acao: string; total: number }[] } {
  const idades = pesquisas.map((p) => Number(p.consumidor_idade)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 120);
  const mapa = new Map<string, number>();
  for (const p of pesquisas) { const a = p.acao_nome || 'Sem ação'; mapa.set(a, (mapa.get(a) ?? 0) + 1); }
  return {
    total: pesquisas.length,
    idadeMedia: idades.length ? Math.round(idades.reduce((s, n) => s + n, 0) / idades.length) : null,
    porAcao: [...mapa.entries()].map(([acao, total]) => ({ acao, total })).sort((a, b) => b.total - a.total || a.acao.localeCompare(b.acao, 'pt')),
  };
}
