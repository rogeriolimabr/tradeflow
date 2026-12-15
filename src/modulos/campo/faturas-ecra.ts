/** Regras puras do ecrã das faturas de troca (o servidor decide duplicidade, conferência e anulação; isto só ordena e resume). */

export type FaturaEcra = { id: string; numero_original?: string | null; loja_nome?: string | null; valor_kz?: number | null; estado: string; data_fatura?: string | null; data?: string | null; promotora_nome?: string | null; foto_reutilizada_mesma_fatura?: boolean | null };

export const ROTULO_ESTADO_FATURA: Record<string, string> = { EM_REVISAO: 'Em revisão', VALIDA: 'Válida', ANULADA: 'Anulada' };

const PESO: Record<string, number> = { EM_REVISAO: 0, VALIDA: 1, ANULADA: 2 };

/** Por conferir primeiro; dentro do estado, o dia mais recente e o número da fatura. */
export function ordenarFaturas<T extends FaturaEcra>(faturas: readonly T[]): T[] {
  return [...faturas].sort((a, b) => (PESO[a.estado] ?? 9) - (PESO[b.estado] ?? 9) || (b.data ?? b.data_fatura ?? '').localeCompare(a.data ?? a.data_fatura ?? '') || (a.numero_original ?? '').localeCompare(b.numero_original ?? '', 'pt'));
}

/** O valor só soma as faturas válidas (as em revisão ainda não contam e as anuladas nunca); Kz inteiros. */
export function resumoDeFaturas(faturas: readonly FaturaEcra[]): { porConferir: number; validas: number; anuladas: number; valorValidoKz: number; fotosRepetidas: number } {
  const validas = faturas.filter((f) => f.estado === 'VALIDA');
  return {
    porConferir: faturas.filter((f) => f.estado === 'EM_REVISAO').length, validas: validas.length, anuladas: faturas.filter((f) => f.estado === 'ANULADA').length,
    valorValidoKz: Math.round(validas.reduce((t, f) => t + (Number.isFinite(Number(f.valor_kz)) ? Number(f.valor_kz) : 0), 0)), fotosRepetidas: faturas.filter((f) => f.foto_reutilizada_mesma_fatura === true).length,
  };
}
