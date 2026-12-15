/** Regras puras do ecrã de Provas do campo (produtos provados ao consumidor; o servidor decide quem vê). */

export type ProvaEcra = { id: string; acao_nome?: string | null; promotora_nome?: string | null; produto_nome?: string | null; quantidade?: number | null; unidade?: string | null; local?: string | null; data?: string | null; feedback_consumidor?: string | null };

/** Mais recentes primeiro; no mesmo dia, por produto. */
export function ordenarProvas<T extends ProvaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || (a.produto_nome ?? '').localeCompare(b.produto_nome ?? '', 'pt'));
}

/** Total provado por produto (quantidades não numéricas contam 0); o produto mais provado primeiro. */
export function totaisPorProduto(lista: readonly ProvaEcra[]): { produto: string; quantidade: number; registos: number }[] {
  const mapa = new Map<string, { quantidade: number; registos: number }>();
  for (const p of lista) {
    const nome = (p.produto_nome ?? '').trim() || 'Sem produto';
    const q = Number(p.quantidade);
    const t = mapa.get(nome) ?? { quantidade: 0, registos: 0 };
    mapa.set(nome, { quantidade: t.quantidade + (Number.isFinite(q) ? q : 0), registos: t.registos + 1 });
  }
  return [...mapa.entries()].map(([produto, t]) => ({ produto, ...t })).sort((a, b) => b.quantidade - a.quantidade || a.produto.localeCompare(b.produto, 'pt'));
}
