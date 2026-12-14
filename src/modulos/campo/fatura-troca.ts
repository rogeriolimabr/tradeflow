// Faturas de troca (réplica de FaturaTroca do Base44): normalização do número e leitura de duplicados, regras puras.

/** Maiúsculas, sem espaços, hífens, barras nem pontos; zeros à esquerda preservados. */
export function normalizarNumeroFatura(original: unknown): string { // tipo-unknown: texto livre do formulário
  return String(original ?? '').toUpperCase().replace(/[\s\-/.\\]/g, '');
}

/** Chave de duplicidade: o normalizado sem zeros à esquerda (00123 = 123 = 12-3). */
export function chaveNumeroFatura(original: unknown): string { // tipo-unknown: texto livre do formulário
  return normalizarNumeroFatura(original).replace(/^0+(?=.)/, '');
}

export type FaturaRef = Record<string, unknown>; // tipo-unknown: registo genérico do armazenamento

/**
 * Anti-reutilização da fotografia: a mesma foto (hash) noutra fatura é recusada (409); na mesma fatura, loja e dia
 * (a mesma compra pode gerar vários cupões) fica só como nota para o supervisor.
 */
export function avaliarFotoFatura(nova: FaturaRef, existentes: readonly FaturaRef[]): 'LIVRE' | 'REUTILIZADA_MESMA_FATURA' | 'REUTILIZADA_OUTRA_FATURA' {
  const hash = String(nova.foto_hash ?? '');
  if (!hash) return 'LIVRE';
  const iguais = existentes.filter((e) => String(e.foto_hash ?? '') === hash);
  if (!iguais.length) return 'LIVRE';
  const mesma = iguais.every((e) => e.numero_match === nova.numero_match && e.loja_nome === nova.loja_nome && e.data_fatura === nova.data_fatura);
  return mesma ? 'REUTILIZADA_MESMA_FATURA' : 'REUTILIZADA_OUTRA_FATURA';
}

export const ESTADOS_FATURA = ['VALIDA', 'EM_REVISAO', 'ANULADA'] as const;

/** Transições da conferência: EM_REVISAO decide-se (VALIDA ou ANULADA); VALIDA só se anula; ANULADA é final. */
export function transicaoFaturaPermitida(de: string, para: string): boolean {
  if (de === para) return true;
  if (de === 'EM_REVISAO') return para === 'VALIDA' || para === 'ANULADA';
  if (de === 'VALIDA') return para === 'ANULADA';
  return false;
}
