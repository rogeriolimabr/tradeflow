/** Regras puras do ecrã da Presença da supervisão (o servidor grava check-in e check-out; isto só ordena e resume). */

export type PresencaSupervisorEcra = {
  id: string;
  colaborador_nome?: string | null;
  data?: string | null;
  checkin_hora?: string | null;
  checkin_loja?: string | null;
  checkout_hora?: string | null;
  checkout_loja?: string | null;
  pendencias_json?: string | null;
  observacoes?: string | null;
};

/** Dia aberto = tem entrada e ainda não tem saída. */
export function diaAberto(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora'>): boolean {
  return Boolean(p.checkin_hora) && !p.checkout_hora;
}

/** Dia mais recente primeiro; no mesmo dia, os dias abertos antes dos fechados, depois por nome. */
export function ordenarPresencasSupervisor<T extends PresencaSupervisorEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    (b.data ?? '').localeCompare(a.data ?? '')
    || Number(diaAberto(b)) - Number(diaAberto(a))
    || (a.colaborador_nome ?? '').localeCompare(b.colaborador_nome ?? '', 'pt'));
}

/** Pendências guardadas como lista JSON de textos; qualquer outra coisa conta como vazia. */
export function pendenciasDaPresenca(p: Pick<PresencaSupervisorEcra, 'pendencias_json'>): string[] {
  if (!p.pendencias_json) return [];
  try {
    const v: unknown = JSON.parse(p.pendencias_json); // tipo-unknown: JSON do campo, validado a seguir
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];
  } catch {
    return [];
  }
}

export function resumoDePresencasSupervisor(lista: readonly PresencaSupervisorEcra[]): { abertas: number; fechadas: number; comPendencias: number } {
  const abertas = lista.filter(diaAberto).length;
  return { abertas, fechadas: lista.length - abertas, comPendencias: lista.filter((p) => pendenciasDaPresenca(p).length > 0).length };
}

export function periodoDaPresenca(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora'>): string {
  if (!p.checkin_hora) return '—';
  return p.checkout_hora ? `${p.checkin_hora}–${p.checkout_hora}` : `${p.checkin_hora}–em curso`;
}
