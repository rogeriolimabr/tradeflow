/** Regras puras do ecrã de Presença da supervisão (o servidor decide o que cada pessoa vê; isto só agrupa e resume para mostrar). */

export type PresencaSupervisorEcra = {
  id: string; data?: string | null; colaborador_nome?: string | null;
  checkin_hora?: string | null; checkin_loja?: string | null; checkout_hora?: string | null; checkout_loja?: string | null;
  pendencias_json?: string | null; observacoes?: string | null;
};

/** Pendências guardadas em JSON (lista de textos); texto inválido conta como sem pendências. */
export function pendenciasDaPresenca(p: Pick<PresencaSupervisorEcra, 'pendencias_json'>): string[] {
  if (!p.pendencias_json) return [];
  try {
    const lista: unknown = JSON.parse(p.pendencias_json); // tipo-unknown: texto JSON gravado no servidor, validado aqui
    return Array.isArray(lista) ? lista.map((t) => String(t ?? '').trim()).filter((t) => t !== '') : [];
  } catch { return []; }
}

/** Dias abertos (com entrada, sem saída) primeiro; depois o dia mais recente e a hora de entrada mais recente. */
export function ordenarPresencasSupervisor<T extends PresencaSupervisorEcra>(presencas: readonly T[]): T[] {
  const aberto = (p: T) => (p.checkin_hora && !p.checkout_hora ? 0 : 1);
  return [...presencas].sort((a, b) =>
    aberto(a) - aberto(b) || (b.data ?? '').localeCompare(a.data ?? '') || (b.checkin_hora ?? '').localeCompare(a.checkin_hora ?? ''));
}

export function resumoDePresencasSupervisor(presencas: readonly PresencaSupervisorEcra[]): { emCurso: number; fechados: number; comPendencias: number } {
  return {
    emCurso: presencas.filter((p) => p.checkin_hora && !p.checkout_hora).length,
    fechados: presencas.filter((p) => p.checkin_hora && p.checkout_hora).length,
    comPendencias: presencas.filter((p) => pendenciasDaPresenca(p).length > 0).length,
  };
}

/** «09:05 → 17:30», «09:05 → em curso» ou «—» (horas já em Luanda, vindas do servidor). */
export function intervaloDoDia(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora'>): string {
  if (!p.checkin_hora) return '—';
  return `${p.checkin_hora} → ${p.checkout_hora ?? 'em curso'}`;
}
