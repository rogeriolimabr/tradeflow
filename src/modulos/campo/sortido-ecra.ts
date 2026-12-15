/** Regras puras do ecrã de Sortido da rede (só o administrador grava; isto agrupa os ativos por rede e loja para leitura). */

export type SortidoEcra = { id: string; rede?: string | null; loja_id?: string | null; loja_nome?: string | null; produto_nome?: string | null; ean?: string | null; ativo?: boolean | null };

export type GrupoSortido<T extends SortidoEcra = SortidoEcra> = { chave: string; titulo: string; itens: T[] };

/** Só os ativos; um grupo por rede (sortido da rede) e um por loja (o da loja tem prioridade); produtos por nome. */
export function agruparSortido<T extends SortidoEcra>(registos: readonly T[]): GrupoSortido<T>[] {
  const grupos = new Map<string, GrupoSortido<T>>();
  for (const r of registos) {
    if (r.ativo === false) continue;
    const rede = (r.rede ?? '').trim() || 'Sem rede';
    const loja = r.loja_id ? (r.loja_nome ?? '').trim() || 'Loja' : null;
    const chave = loja ? `loja:${r.loja_id}` : `rede:${rede}`;
    const titulo = loja ? `${loja} · ${rede}` : `Toda a rede ${rede}`;
    const g = grupos.get(chave) ?? { chave, titulo, itens: [] };
    g.itens.push(r);
    grupos.set(chave, g);
  }
  for (const g of grupos.values()) g.itens.sort((a, b) => (a.produto_nome ?? '').localeCompare(b.produto_nome ?? '', 'pt'));
  return [...grupos.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt'));
}

export function resumoDeSortido(registos: readonly SortidoEcra[]): { produtos: number; redes: number; lojas: number } {
  const ativos = registos.filter((r) => r.ativo !== false);
  return {
    produtos: ativos.length,
    redes: new Set(ativos.filter((r) => !r.loja_id).map((r) => (r.rede ?? '').trim())).size,
    lojas: new Set(ativos.filter((r) => r.loja_id).map((r) => r.loja_id)).size,
  };
}
