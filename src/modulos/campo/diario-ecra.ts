/** Regras puras do ecrã do Diário do campo (o servidor decide quem vê o quê e fecha o dia; isto só ordena e resume). */

export type RegistoDiarioEcra = { id: string; colaborador_nome?: string | null; data?: string | null; acao_nome?: string | null; status: string; pontos_ganhos?: number | null; checkin_em?: string | null; checkout_em?: string | null; motivo_fechamento?: string | null };

export const ROTULO_ESTADO_DIARIO: Record<string, string> = { RASCUNHO: 'Dia aberto', FINALIZADO: 'Finalizado', SEM_CHECKOUT: 'Sem check-out', FECHADO_AUTO: 'Fechado automaticamente' };

const PESO: Record<string, number> = { SEM_CHECKOUT: 0, RASCUNHO: 1, FECHADO_AUTO: 2, FINALIZADO: 3 };

/** Dias sem check-out e dias abertos primeiro (pedem ação); depois os fechados; dentro do estado, o dia mais recente e o nome. */
export function ordenarDiarios<T extends RegistoDiarioEcra>(registos: readonly T[]): T[] {
  return [...registos].sort((a, b) => (PESO[a.status] ?? 9) - (PESO[b.status] ?? 9) || (b.data ?? '').localeCompare(a.data ?? '') || (a.colaborador_nome ?? '').localeCompare(b.colaborador_nome ?? '', 'pt'));
}

export function resumoDeDiarios(registos: readonly RegistoDiarioEcra[]): { abertos: number; semCheckout: number; finalizados: number; pontos: number } {
  const n = (...s: string[]) => registos.filter((r) => s.includes(r.status)).length;
  return { abertos: n('RASCUNHO'), semCheckout: n('SEM_CHECKOUT'), finalizados: n('FINALIZADO', 'FECHADO_AUTO'), pontos: registos.reduce((t, r) => t + (Number.isFinite(Number(r.pontos_ganhos)) ? Number(r.pontos_ganhos) : 0), 0) };
}
