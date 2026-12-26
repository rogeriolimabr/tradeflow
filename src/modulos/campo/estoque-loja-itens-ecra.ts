/** Regras puras do ecrã de Itens de stock da visita (o servidor calcula stock, rutura e cobertura; isto só ordena e resume). */

export type ItemEstoqueEcra = {
  id: string;
  ponto?: string | null;
  produto_nome?: string | null;
  data?: string | null;
  stock_unidades?: number | null;
  rutura?: boolean | null;
  dias_cobertura?: number | null;
  validade?: string | null;
  pvp_praticado?: number | null;
  pvp_referencia?: number | null;
};

/** Em rutura primeiro; depois o dia mais recente e, a seguir, a menor cobertura (a que acaba antes). */
export function ordenarItensEstoque<T extends ItemEstoqueEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(b.rutura === true) - Number(a.rutura === true) || (b.data ?? '').localeCompare(a.data ?? '') || (a.dias_cobertura ?? Infinity) - (b.dias_cobertura ?? Infinity));
}

export function resumoDeItensEstoque(lista: readonly ItemEstoqueEcra[]): { total: number; emRutura: number; acimaDoPvp: number } {
  return {
    total: lista.length,
    emRutura: lista.filter((i) => i.rutura === true).length,
    acimaDoPvp: lista.filter((i) => Number(i.pvp_referencia) > 0 && Number(i.pvp_praticado) > Number(i.pvp_referencia)).length,
  };
}
