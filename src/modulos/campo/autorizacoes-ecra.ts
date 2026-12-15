/** Regras puras do ecrã de Autorizações de check-in (a decisão é do servidor e só da supervisão; isto só ordena e resume). */

export type AutorizacaoEcra = { id: string; tipo?: string | null; status: string; colaborador_nome?: string | null; acao_nome?: string | null; data: string; ponto?: string | null; motivo?: string | null; motivo_decisao?: string | null; decidido_por_nome?: string | null };

/** Pendentes primeiro (as mais antigas antes, para decidir por ordem de chegada); depois as decididas, mais recentes antes. */
export function ordenarAutorizacoes<T extends AutorizacaoEcra>(lista: readonly T[]): T[] {
  const pend = (a: AutorizacaoEcra) => a.status === 'PENDENTE';
  return [...lista].sort((a, b) => Number(!pend(a)) - Number(!pend(b)) || (pend(a) ? a.data.localeCompare(b.data) : b.data.localeCompare(a.data)));
}

export function resumoDeAutorizacoes(lista: readonly AutorizacaoEcra[]): { pendentes: number; aprovadas: number; recusadas: number; saidasAntecipadas: number } {
  return {
    pendentes: lista.filter((a) => a.status === 'PENDENTE').length,
    aprovadas: lista.filter((a) => a.status === 'APROVADO').length,
    recusadas: lista.filter((a) => a.status === 'RECUSADO').length,
    saidasAntecipadas: lista.filter((a) => a.tipo === 'SAIDA_ANTECIPADA' && a.status === 'PENDENTE').length,
  };
}

export function rotuloDoTipo(tipo: string | null | undefined): string {
  return tipo === 'SAIDA_ANTECIPADA' ? 'Saída antecipada' : 'Check-in fora do horário';
}
