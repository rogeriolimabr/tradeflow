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

/** Tem entrada e não tem saída. */
function semSaidaRegistada(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora'>): boolean {
  return Boolean(p.checkin_hora) && !p.checkout_hora;
}

/** Dia passado (data anterior a `hoje`, dia de Luanda AAAA-MM-DD); sem data não conta como passado. */
function ehDiaPassado(p: Pick<PresencaSupervisorEcra, 'data'>, hoje: string): boolean {
  return Boolean(p.data) && (p.data as string) < hoje;
}

/** Dia aberto = tem entrada, não tem saída e é de hoje (o servidor só aceita a saída no próprio dia). */
export function diaAberto(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora' | 'data'>, hoje: string): boolean {
  return semSaidaRegistada(p) && !ehDiaPassado(p, hoje);
}

/** Dia passado com entrada e sem saída: nunca fecha, por isso não é «em curso» (issue #548). */
export function diaSemSaida(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora' | 'data'>, hoje: string): boolean {
  return semSaidaRegistada(p) && ehDiaPassado(p, hoje);
}

/** Dia mais recente primeiro; no mesmo dia, os dias abertos antes dos fechados, depois por nome. */
export function ordenarPresencasSupervisor<T extends PresencaSupervisorEcra>(lista: readonly T[], hoje: string): T[] {
  return [...lista].sort((a, b) =>
    (b.data ?? '').localeCompare(a.data ?? '')
    || Number(diaAberto(b, hoje)) - Number(diaAberto(a, hoje))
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

export function resumoDePresencasSupervisor(lista: readonly PresencaSupervisorEcra[], hoje: string): { abertas: number; semSaida: number; fechadas: number; comPendencias: number } {
  const abertas = lista.filter((p) => diaAberto(p, hoje)).length;
  const semSaida = lista.filter((p) => diaSemSaida(p, hoje)).length;
  return { abertas, semSaida, fechadas: lista.length - abertas - semSaida, comPendencias: lista.filter((p) => pendenciasDaPresenca(p).length > 0).length };
}

export function periodoDaPresenca(p: Pick<PresencaSupervisorEcra, 'checkin_hora' | 'checkout_hora' | 'data'>, hoje: string): string {
  if (!p.checkin_hora) return '—';
  if (p.checkout_hora) return `${p.checkin_hora}–${p.checkout_hora}`;
  return `${p.checkin_hora}–${ehDiaPassado(p, hoje) ? 'sem saída' : 'em curso'}`;
}
