/** Regras puras do ecrã de Vendas diárias da loja (réplica de VendaCampo; o servidor calcula o total e vincula a ação, isto só ordena e resume). */

export type VendaEcra = {
  id: string;
  data?: string | null;
  produto_id?: string | null;
  produto_nome?: string | null;
  quantidade?: number | null;
  valor_total_kz?: number | null;
  estado_validacao?: string | null;
  _ref?: Record<string, { titulo?: string | null }>;
};

/** Nome do produto: o do catálogo vem em `_ref.produto_id.titulo`; `produto_nome` só existe para produto fora do catálogo. */
export function nomeDoProduto(v: VendaEcra): string {
  return (v._ref?.produto_id?.titulo || v.produto_nome || '').trim() || 'Produto sem nome';
}

export const ROTULO_ESTADO_VENDA: Record<string, string> = { DECLARADA: 'Declarada', REVISTA: 'Revista' };

// tipo-unknown: o valor vem do servidor sem tipo garantido; converte-se aqui.
function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Por rever primeiro; dentro do estado, o dia mais recente à frente. */
export function ordenarVendas<T extends VendaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(a.estado_validacao === 'REVISTA') - Number(b.estado_validacao === 'REVISTA') || (b.data ?? '').localeCompare(a.data ?? ''));
}

export function resumoDeVendas(lista: readonly VendaEcra[]): { total: number; porRever: number; foraCatalogo: number; valorKz: number } {
  return {
    total: lista.length,
    porRever: lista.filter((v) => v.estado_validacao !== 'REVISTA').length,
    foraCatalogo: lista.filter((v) => !String(v.produto_id ?? '').trim()).length,
    valorKz: Math.round(lista.reduce((s, v) => s + Math.max(0, numero(v.valor_total_kz)), 0) * 100) / 100,
  };
}
