// Regras puras do sortido por rede e por loja (réplica de SortidoRede.jsx do Base44). Não lê nem grava nada.

/** Texto de comparação: sem acentos, sem maiúsculas, espaços únicos. */
export function normalizarRede(r: string | null | undefined): string {
  return (r ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** O sortido é de uma loja (e leva a rede dela) ou de uma rede inteira (sem loja): nunca nenhum dos dois. */
export function erroEscopoSortido(o: { rede?: string | null; lojaId?: string | null }): { campo: 'rede' | 'loja_id'; mensagem: string } | null {
  const temLoja = !!(o.lojaId ?? '').trim();
  if (!temLoja && !(o.rede ?? '').trim()) return { campo: 'rede', mensagem: 'Indique a rede ou a loja do sortido.' };
  return null;
}

/** Chave do produto no seu escopo (loja, ou rede sem loja): o mesmo produto não entra duas vezes. */
export function chaveSortido(o: { rede?: string | null; lojaId?: string | null; produtoId: string }): string {
  const lojaId = (o.lojaId ?? '').trim();
  return lojaId ? `loja:${lojaId}:${o.produtoId}` : `rede:${normalizarRede(o.rede)}:${o.produtoId}`;
}

/** Sortido que vale numa loja: o da loja (se tiver produtos ativos) tem prioridade sobre o da rede. */
export function sortidoDaLoja<T extends { rede?: string | null; loja_id?: string | null; produto_id: string; ativo?: boolean | number | null }>(itens: T[], loja: { id: string; rede?: string | null }): T[] {
  const ativos = itens.filter((i) => i.ativo === true || i.ativo === 1);
  const daLoja = ativos.filter((i) => i.loja_id === loja.id);
  if (daLoja.length) return daLoja;
  const rede = normalizarRede(loja.rede);
  return rede ? ativos.filter((i) => !i.loja_id && normalizarRede(i.rede) === rede) : [];
}

/**
 * Produto fora do sortido da loja (réplica de addProduto do CheckDiario do Base44): só conta se a loja usa sortido, tem
 * sortido ativo (o da loja, senão o da rede) e o produto não está nele. Sem sortido ou sem produto do catálogo = dentro.
 */
export function foraDoSortido<T extends { rede?: string | null; loja_id?: string | null; produto_id: string; ativo?: boolean | number | null }>(
  itens: T[], loja: { id: string; rede?: string | null; usa_sortido?: boolean | number | null }, produtoId: string | null | undefined,
): boolean {
  if (!(loja.usa_sortido === true || loja.usa_sortido === 1) || !(produtoId ?? '').trim()) return false;
  const doSortido = sortidoDaLoja(itens, loja);
  return doSortido.length > 0 && !doSortido.some((i) => i.produto_id === produtoId);
}
