/** Regras puras do ecrã dos itens do check: só leitura, problemas de stock primeiro. */

export type ItemCheckEcra = { id: string; produto?: string | null; preco?: number | null; estoque_qtd?: number | null; frente?: number | null; validade?: string | null; status?: string | null };

const PESO: Record<string, number> = { VENCIDO: 0, RUPTURA_TOTAL: 1, PROXIMO_VENCIMENTO: 2, BAIXO: 3, ABASTECIDO: 4, OFF: 5 };
const peso = (i: ItemCheckEcra): number => PESO[i.status ?? ''] ?? 4;

/** Vencido, ruptura, próximo do vencimento e baixo primeiro; depois por nome do produto. */
export function ordenarItensCheck<T extends ItemCheckEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => peso(a) - peso(b) || (a.produto ?? '').localeCompare(b.produto ?? ''));
}

export function resumoDeItensCheck(lista: readonly ItemCheckEcra[]): { total: number; rupturas: number; baixos: number; vencidos: number; proximosVencimento: number } {
  const n = (s: string): number => lista.filter((i) => i.status === s).length;
  return { total: lista.length, rupturas: n('RUPTURA_TOTAL'), baixos: n('BAIXO'), vencidos: n('VENCIDO'), proximosVencimento: n('PROXIMO_VENCIMENTO') };
}
