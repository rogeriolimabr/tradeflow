/** Regras puras do ecrã de Produtos da concorrência (só leitura; o cadastro e a trava de duplicados vivem no recurso). */

export type ProdutoConcorrenteEcra = { id: string; nome?: string | null; marca?: string | null; categoria?: string | null; embalagem?: string | null; peso_volume?: string | null; ean?: string | null };

/** Por marca e depois por nome; sem marca no fim. */
export function ordenarProdutosConcorrentes<T extends ProdutoConcorrenteEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(!a.marca) - Number(!b.marca)
    || (a.marca ?? '').localeCompare(b.marca ?? '')
    || (a.nome ?? '').localeCompare(b.nome ?? ''));
}

/** Filtra por nome, marca, categoria ou EAN, sem acentos nem maiúsculas. */
export function filtrarProdutosConcorrentes<T extends ProdutoConcorrenteEcra>(lista: readonly T[], termo: string): T[] {
  const norm = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const t = norm(termo).trim();
  if (!t) return [...lista];
  return lista.filter((p) => [p.nome, p.marca, p.categoria, p.ean].some((c) => norm(c).includes(t)));
}

export function resumoDeProdutosConcorrentes(lista: readonly ProdutoConcorrenteEcra[]): { total: number; marcas: number; semEan: number } {
  return {
    total: lista.length,
    marcas: new Set(lista.map((p) => (p.marca ?? '').trim().toLowerCase()).filter(Boolean)).size,
    semEan: lista.filter((p) => !(p.ean ?? '').trim()).length,
  };
}
