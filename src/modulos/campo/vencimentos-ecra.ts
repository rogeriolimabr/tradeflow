/** Regras puras do ecrã de Vencimentos (o servidor calcula dias e estado; a gestão marca «resolvido»; isto só ordena e resume). */

export type VencimentoEcra = { id: string; produto_nome?: string | null; loja_nome?: string | null; lote?: string | null; data_validade?: string | null; quantidade?: number | null; dias_para_vencer?: number | null; status?: string | null };

export const ROTULO_VENCIMENTO: Record<string, string> = { ok: 'OK', atencao_30d: 'Atenção 30 dias', alerta_15d: 'Alerta 15 dias', vencido: 'Vencido', resolvido: 'Resolvido' };

/** Por tratar: tudo o que não está OK nem resolvido. */
export function porTratarVencimento(v: Pick<VencimentoEcra, 'status'>): boolean {
  return v.status === 'vencido' || v.status === 'alerta_15d' || v.status === 'atencao_30d';
}

/** Vencidos primeiro, depois alerta, atenção, OK e resolvidos; dentro do mesmo estado, o que vence mais cedo. */
export function ordenarVencimentos<T extends VencimentoEcra>(registos: readonly T[]): T[] {
  const peso: Record<string, number> = { vencido: 0, alerta_15d: 1, atencao_30d: 2, ok: 3, resolvido: 4 };
  return [...registos].sort((a, b) => (peso[a.status ?? 'ok'] ?? 3) - (peso[b.status ?? 'ok'] ?? 3) || (a.data_validade ?? '').localeCompare(b.data_validade ?? ''));
}

export function resumoDeVencimentos(registos: readonly VencimentoEcra[]): { vencidos: number; emAlerta: number; unidadesEmRisco: number } {
  const abertos = registos.filter(porTratarVencimento);
  return {
    vencidos: abertos.filter((v) => v.status === 'vencido').length,
    emAlerta: abertos.filter((v) => v.status !== 'vencido').length,
    unidadesEmRisco: abertos.reduce((s, v) => s + (v.quantidade ?? 0), 0),
  };
}
