/** Regras puras do ecrã de Curtidas da TV (só leitura; o e-mail de quem curtiu nunca se mostra). */

export type CurtidaTvGestaoEcra = { id: string; conteudo_id?: string | null; categoria?: string | null; user_nome?: string | null; data_hora?: string | null };

export function ordenarCurtidasTv<T extends CurtidaTvGestaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

/** Total de curtidas por categoria de conteúdo, da mais curtida para a menos; sem categoria fica em «Sem categoria». */
export function curtidasPorCategoria(lista: readonly CurtidaTvGestaoEcra[]): { categoria: string; total: number }[] {
  const m = new Map<string, number>();
  for (const c of lista) { const k = c.categoria?.trim() || 'Sem categoria'; m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total || a.categoria.localeCompare(b.categoria));
}
