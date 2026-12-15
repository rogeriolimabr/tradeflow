/** Regras puras do ecrã de Preços da concorrência (o servidor guarda o histórico e quem definiu; isto só agrupa por loja e resume). */

export type PrecoConcorrenteEcra = { id: string; loja_id?: string | null; loja_nome?: string | null; produto_concorrente_nome?: string | null; marca?: string | null; preco?: number | null; nao_tem_na_loja?: boolean | null; observado_em?: string | null };

export type GrupoPrecos<T extends PrecoConcorrenteEcra = PrecoConcorrenteEcra> = { chave: string; titulo: string; itens: T[] };

/** Um grupo por loja; dentro, por marca e nome do produto. */
export function agruparPrecosPorLoja<T extends PrecoConcorrenteEcra>(registos: readonly T[]): GrupoPrecos<T>[] {
  const grupos = new Map<string, GrupoPrecos<T>>();
  for (const r of registos) {
    const chave = r.loja_id ?? 'sem-loja';
    const g = grupos.get(chave) ?? { chave, titulo: (r.loja_nome ?? '').trim() || 'Loja', itens: [] };
    g.itens.push(r);
    grupos.set(chave, g);
  }
  const nome = (r: PrecoConcorrenteEcra) => `${r.marca ?? ''} ${r.produto_concorrente_nome ?? ''}`;
  for (const g of grupos.values()) g.itens.sort((a, b) => nome(a).localeCompare(nome(b), 'pt'));
  return [...grupos.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt'));
}

export function resumoDePrecos(registos: readonly PrecoConcorrenteEcra[]): { precos: number; lojas: number; semNaLoja: number } {
  return {
    precos: registos.filter((r) => !r.nao_tem_na_loja).length,
    lojas: new Set(registos.map((r) => r.loja_id ?? 'sem-loja')).size,
    semNaLoja: registos.filter((r) => r.nao_tem_na_loja).length,
  };
}
