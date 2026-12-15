/** Regras puras do ecrã de Presenças nas ações (o servidor decide o que cada pessoa vê; isto só agrupa e resume para mostrar). */

export type PresencaEcra = {
  id: string; status: string; data?: string | null; acao_nome?: string | null; colaborador_nome?: string | null;
  checkin_em?: string | null; checkout_em?: string | null; checkout_com_pendencias?: boolean | null; foto_checkin_pendente?: boolean | null;
};

export const ROTULO_ESTADO_PRESENCA: Record<string, string> = {
  CHECKIN: 'Em visita', CONCLUIDO: 'Concluído', SAIU_SEM_CONCLUIR: 'Saiu sem concluir', INCOMPLETO: 'Incompleto',
  SAIDA_ANTECIPADA: 'Saída antecipada', PENDENTE_APROVACAO: 'Por aprovar', APROVADO: 'Aprovada', CONTESTADO: 'Contestada',
};

/** Prioridade de atenção: por aprovar e em visita primeiro; as fechadas sem problema no fim. */
const PESO: Record<string, number> = { PENDENTE_APROVACAO: 0, CHECKIN: 1, SAIDA_ANTECIPADA: 2, SAIU_SEM_CONCLUIR: 3, INCOMPLETO: 3, CONTESTADO: 4 };

/** Por atenção, depois o dia mais recente, depois a hora de entrada mais recente. */
export function ordenarPresencas<T extends PresencaEcra>(presencas: readonly T[]): T[] {
  return [...presencas].sort((a, b) =>
    (PESO[a.status] ?? 5) - (PESO[b.status] ?? 5) || (b.data ?? '').localeCompare(a.data ?? '') || (b.checkin_em ?? '').localeCompare(a.checkin_em ?? ''));
}

export function resumoDePresencas(presencas: readonly PresencaEcra[]): { emVisita: number; porAprovar: number; comPendencias: number; fotoPendente: number } {
  return {
    emVisita: presencas.filter((p) => p.status === 'CHECKIN').length,
    porAprovar: presencas.filter((p) => p.status === 'PENDENTE_APROVACAO').length,
    comPendencias: presencas.filter((p) => p.checkout_com_pendencias === true).length,
    fotoPendente: presencas.filter((p) => p.foto_checkin_pendente === true).length,
  };
}

/** «09:05 → 17:30», «09:05 → em curso» ou «—»; horas lidas do ISO (UTC) sem inventar fuso. */
export function intervaloDaVisita(p: Pick<PresencaEcra, 'checkin_em' | 'checkout_em'>): string {
  const hora = (iso?: string | null) => (iso && /T(\d{2}:\d{2})/.exec(iso)?.[1]) || null;
  const a = hora(p.checkin_em);
  if (!a) return '—';
  return `${a} → ${hora(p.checkout_em) ?? 'em curso'}`;
}
