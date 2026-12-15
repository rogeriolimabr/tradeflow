/** Regras puras do ecrã de Reabastecimentos (o servidor carimba data e hora; a conquista de espaço sem prova fica por confirmar; isto só ordena e resume). */

export type ReabastecimentoEcra = { id: string; data?: string | null; hora?: string | null; loja_nome?: string | null; produto_nome?: string | null; tipo_operacao?: string | null; quantidade_reposta?: number | null; conquista_confirmada?: boolean | null };

export const ROTULO_OPERACAO: Record<string, string> = { REABASTECIMENTO: 'Reabastecimento', CONQUISTA_ESPACO: 'Conquista de espaço' };

/** Conquista de espaço ainda por confirmar (vazio = por confirmar). */
export function conquistaPorConfirmar(r: Pick<ReabastecimentoEcra, 'tipo_operacao' | 'conquista_confirmada'>): boolean {
  return r.tipo_operacao === 'CONQUISTA_ESPACO' && r.conquista_confirmada == null;
}

/** Por confirmar primeiro; depois o mais recente primeiro (data e hora). */
export function ordenarReabastecimentos<T extends ReabastecimentoEcra>(registos: readonly T[]): T[] {
  const chave = (r: T) => `${r.data ?? ''} ${r.hora ?? ''}`;
  return [...registos].sort((a, b) => Number(conquistaPorConfirmar(b)) - Number(conquistaPorConfirmar(a)) || chave(b).localeCompare(chave(a)));
}

export function resumoDeReabastecimentos(registos: readonly ReabastecimentoEcra[]): { reposicoes: number; conquistas: number; porConfirmar: number; unidades: number } {
  return {
    reposicoes: registos.filter((r) => r.tipo_operacao !== 'CONQUISTA_ESPACO').length,
    conquistas: registos.filter((r) => r.tipo_operacao === 'CONQUISTA_ESPACO').length,
    porConfirmar: registos.filter(conquistaPorConfirmar).length,
    unidades: registos.reduce((s, r) => s + (r.quantidade_reposta ?? 0), 0),
  };
}
