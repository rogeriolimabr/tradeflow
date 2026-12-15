/** Regras puras do ecrã de Escalas das ações (o servidor gera e valida; isto só ordena e resume). */

export type EscalaEcra = { id: string; acao_id?: string | null; pessoa_nome?: string | null; data: string; ponto?: string | null; status: string; horario_inicio?: string | null; horario_fim?: string | null; substituto_nome?: string | null };

const PESO: Record<string, number> = { PLANEADA: 0, CONFIRMADA: 1, SUBSTITUIDA: 2, CANCELADA: 3 };

/** Por dia (mais próximo primeiro) e, no mesmo dia, planeadas antes das confirmadas, substituídas e canceladas. */
export function ordenarEscalas<T extends EscalaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => a.data.localeCompare(b.data) || (PESO[a.status] ?? 4) - (PESO[b.status] ?? 4) || (a.pessoa_nome ?? '').localeCompare(b.pessoa_nome ?? '', 'pt'));
}

export function resumoDeEscalas(lista: readonly EscalaEcra[]): { planeadas: number; confirmadas: number; substituidas: number; canceladas: number } {
  const n = (s: string) => lista.filter((e) => e.status === s).length;
  return { planeadas: n('PLANEADA'), confirmadas: n('CONFIRMADA'), substituidas: n('SUBSTITUIDA'), canceladas: n('CANCELADA') };
}

/** Escalas de um dia (AAAA-MM-DD), sem as canceladas. */
export function escalasDoDia<T extends EscalaEcra>(lista: readonly T[], dia: string): T[] {
  return ordenarEscalas(lista.filter((e) => e.data === dia && e.status !== 'CANCELADA'));
}

export function horarioDaEscala(e: Pick<EscalaEcra, 'horario_inicio' | 'horario_fim'>): string {
  return e.horario_inicio && e.horario_fim ? `${e.horario_inicio}–${e.horario_fim}` : '—';
}
