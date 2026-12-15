/** Regras puras do ecrã do catálogo de materiais da Visibilidade PDV (só ordena e resume). */

export type MaterialCatalogoEcra = { id: string; codigo?: string | null; nome?: string | null; categoria?: string | null; unidade?: string | null; stock_minimo?: number | null; custo_unitario_kz?: number | null; ativo?: boolean | number | null };

export function materialAtivo(m: MaterialCatalogoEcra): boolean {
  return m.ativo !== false && m.ativo !== 0;
}

/** Ativos primeiro; depois por categoria e nome (sem acentos nem maiúsculas). */
export function ordenarMateriais<T extends MaterialCatalogoEcra>(lista: readonly T[]): T[] {
  const chave = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return [...lista].sort((a, b) => Number(!materialAtivo(a)) - Number(!materialAtivo(b)) || chave(a.categoria).localeCompare(chave(b.categoria)) || chave(a.nome).localeCompare(chave(b.nome)));
}

export function resumoDeMateriais(lista: readonly MaterialCatalogoEcra[]): { total: number; ativos: number; inativos: number; custoTotalKz: number } {
  const ativos = lista.filter(materialAtivo);
  return { total: lista.length, ativos: ativos.length, inativos: lista.length - ativos.length, custoTotalKz: ativos.reduce((s, m) => s + Math.max(0, Math.trunc(Number(m.custo_unitario_kz) || 0)), 0) };
}
