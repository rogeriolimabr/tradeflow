/** Regras puras do ecrã de Stock do campo (o servidor guarda as contagens e marca as «a confirmar»; isto só consolida para mostrar). */
import { buildEstoqueAcao, type ContagemConsolidar, type LojaConsolidada } from './estoque-loja.ts';

export type ContagemEcra = ContagemConsolidar & { id: string; acao_id?: string | null; acao_nome?: string | null; a_confirmar_motivo?: string | null; promotora_nome?: string | null };

export const ROTULO_MOTIVO_CONFIRMAR: Record<string, string> = { ZERO: 'Tudo a zero', DECIMAL: 'Quantidade decimal' };

export type StockDaAcao = { acao_id: string; acao: string; lojas: LojaConsolidada[]; totalUnidades: number; aConfirmar: number };

/** Uma secção por ação (por nome); dentro, vale a última contagem de cada produto por loja e as «a confirmar» ficam fora dos totais. */
export function stockPorAcao(contagens: readonly ContagemEcra[]): StockDaAcao[] {
  const por = new Map<string, { acao: string; itens: ContagemEcra[] }>();
  for (const c of contagens) {
    const k = c.acao_id || c.acao_nome || '—';
    const x = por.get(k) ?? { acao: c.acao_nome || 'Sem ação', itens: [] };
    x.itens.push(c); por.set(k, x);
  }
  return [...por.entries()]
    .map(([acao_id, x]) => ({ acao_id, acao: x.acao, ...buildEstoqueAcao(x.itens) }))
    .sort((a, b) => a.acao.localeCompare(b.acao, 'pt'));
}

/** Contagens à espera de confirmação da supervisão, as mais recentes primeiro. */
export function contagensAConfirmar(contagens: readonly ContagemEcra[], limite = 20): ContagemEcra[] {
  const chave = (c: ContagemEcra) => `${c.data} ${c.hora ?? ''}`;
  return contagens.filter((c) => c.a_confirmar).sort((a, b) => chave(b).localeCompare(chave(a))).slice(0, Math.max(0, limite));
}

/** Resumo do topo: unidades contadas (só as confirmadas), contagens a confirmar e lojas com contagem. */
export function resumoDeStock(contagens: readonly ContagemEcra[]): { unidades: number; aConfirmar: number; lojas: number } {
  const acoes = stockPorAcao(contagens);
  return {
    unidades: acoes.reduce((s, a) => s + a.totalUnidades, 0),
    aConfirmar: acoes.reduce((s, a) => s + a.aConfirmar, 0),
    lojas: new Set(contagens.map((c) => `${c.acao_id ?? ''}\u0000${c.loja_nome}`)).size,
  };
}
