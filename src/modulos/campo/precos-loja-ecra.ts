/** Regras puras do ecrã de Preços por loja (o servidor fixa quem atualizou e o dia; isto só ordena e compara, em Kz inteiros). */

export type PrecoLojaEcra = { id: string; loja?: string | null; produto_nome?: string | null; preco_nosso?: number | null; preco_concorrente?: number | null; marca_concorrente?: string | null; origem?: string | null; atualizado_por_em?: string | null };

export const ROTULO_ORIGEM_PRECO: Record<string, string> = { confirmado: 'Confirmado', estimado: 'Estimado', editado: 'Editado' };

const kz = (n: number | null | undefined) => (Number.isFinite(Number(n)) ? Math.max(0, Math.trunc(Number(n))) : 0);

/** Diferença = nosso − concorrente (positivo = mais caro); `null` quando falta um dos dois preços. */
export function diferencaDePreco(p: PrecoLojaEcra): number | null {
  const nosso = kz(p.preco_nosso);
  const conc = kz(p.preco_concorrente);
  return nosso > 0 && conc > 0 ? nosso - conc : null;
}

/** Estimados primeiro (por confirmar), depois os mais caros que o concorrente; no fim a atualização mais recente. */
export function ordenarPrecosLoja<T extends PrecoLojaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(b.origem === 'estimado') - Number(a.origem === 'estimado')
    || (diferencaDePreco(b) ?? -Infinity) - (diferencaDePreco(a) ?? -Infinity)
    || (b.atualizado_por_em ?? '').localeCompare(a.atualizado_por_em ?? ''));
}

export function resumoDePrecosLoja(lista: readonly PrecoLojaEcra[]): { total: number; estimados: number; maisCaros: number; maisBaratos: number } {
  const dif = lista.map(diferencaDePreco);
  return {
    total: lista.length,
    estimados: lista.filter((p) => p.origem === 'estimado').length,
    maisCaros: dif.filter((d) => d !== null && d > 0).length,
    maisBaratos: dif.filter((d) => d !== null && d < 0).length,
  };
}
