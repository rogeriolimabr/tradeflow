// Regras puras das observações de campo (réplica de ObservacaoCampo / gerirObservacoesCampo do Base44). Não lê nem grava nada.

export const TIPOS_OBSERVACAO = ['JUSTIFICATIVA_FALTA', 'OBSERVACAO_OPERACIONAL', 'VERIFICACAO_CLIENTE', 'OUTRO'] as const;
export const REFERENCIAS_OBSERVACAO = ['PRESENCA', 'DIA', 'LOJA', 'PROMOTORA', 'ACAO', 'TROCA'] as const;
export const MAX_ANEXOS = 10;
export const MAX_TEXTO = 4000;

export type Anexo = { file_uri: string; nome: string; tipo_mime: string; tamanho: number };

/** Texto obrigatório (como o Base44: vazio → «Escreve a observação.»), no máximo 4000 caracteres. */
export function erroTextoObservacao(texto: string | null | undefined): string | null {
  const t = (texto ?? '').trim();
  if (!t) return 'Escreve a observação.';
  if (t.length > MAX_TEXTO) return `Máximo ${MAX_TEXTO} caracteres.`;
  return null;
}

/** Anexos: JSON com lista; só entram os que têm file_uri, no máximo 10, com campos cortados como no Base44. Texto inválido → erro. */
export function lerAnexos(bruto: string | null | undefined): { anexos: Anexo[]; erro: string | null } {
  if (!bruto || !bruto.trim()) return { anexos: [], erro: null };
  // tipo-unknown: JSON vindo do cliente, validado a seguir
  let lista: unknown;
  try { lista = JSON.parse(bruto); } catch { return { anexos: [], erro: 'Anexos inválidos.' }; }
  if (!Array.isArray(lista)) return { anexos: [], erro: 'Anexos inválidos.' };
  // tipo-unknown: valor de um anexo ainda não validado
  const cortar = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const anexos = lista
    // tipo-unknown: elemento da lista, filtrado aqui
    .filter((a): a is Record<string, unknown> => typeof a === 'object' && a !== null && !!(a as Record<string, unknown>).file_uri)
    .slice(0, MAX_ANEXOS)
    .map((a) => ({ file_uri: cortar(a.file_uri, 400), nome: cortar(a.nome, 200), tipo_mime: cortar(a.tipo_mime, 120), tamanho: Number(a.tamanho) || 0 }));
  return { anexos, erro: null };
}
