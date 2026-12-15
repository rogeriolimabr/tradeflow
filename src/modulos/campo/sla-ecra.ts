/** Regras puras do ecrã de SLA de prazos (só leitura; a regra mais específica vale: tipo > prioridade). */

export type SlaEcra = { id: string; entidade?: string | null; categoria?: string | null; prioridade?: string | null; sla_horas?: number | null; ativo?: boolean | number | null };

export const ROTULO_ENTIDADE_SLA: Record<string, string> = { OCORRENCIA: 'Ocorrência', CHECK_DIARIO: 'Check diário' };
export const ROTULO_PRIORIDADE_SLA: Record<string, string> = { CRITICA: 'Crítica', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
const PESO_PRIORIDADE: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

export function slaAtiva(r: SlaEcra): boolean {
  return r.ativo !== false && r.ativo !== 0;
}

/** Regra por tipo ou só por prioridade. */
export function ambitoDaRegra(r: SlaEcra): 'TIPO' | 'PRIORIDADE' {
  return r.categoria ? 'TIPO' : 'PRIORIDADE';
}

/** «48 h», ou «2 d» quando é múltiplo exato de 24 h. */
export function textoPrazoSla(horas: number | null | undefined): string {
  if (!horas || horas < 1) return '—';
  return horas % 24 === 0 && horas >= 48 ? `${horas / 24} d` : `${horas} h`;
}

/** Ativas primeiro; regras por tipo antes das de prioridade; depois prioridade (crítica à frente) e prazo mais curto. */
export function ordenarRegrasSla<T extends SlaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(!slaAtiva(a)) - Number(!slaAtiva(b))
    || Number(ambitoDaRegra(a) === 'PRIORIDADE') - Number(ambitoDaRegra(b) === 'PRIORIDADE')
    || (PESO_PRIORIDADE[a.prioridade ?? ''] ?? 9) - (PESO_PRIORIDADE[b.prioridade ?? ''] ?? 9)
    || (a.sla_horas ?? 0) - (b.sla_horas ?? 0));
}

export function resumoDeRegrasSla(lista: readonly SlaEcra[]): { total: number; ativas: number; porTipo: number; porPrioridade: number } {
  const ativas = lista.filter(slaAtiva);
  return { total: lista.length, ativas: ativas.length, porTipo: ativas.filter((r) => ambitoDaRegra(r) === 'TIPO').length, porPrioridade: ativas.filter((r) => ambitoDaRegra(r) === 'PRIORIDADE').length };
}
