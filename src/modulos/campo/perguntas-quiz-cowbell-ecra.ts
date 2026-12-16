/** Regras puras do ecrã das Perguntas do quiz Cowbell (só leitura; a resposta correta nunca se mostra aqui). */

export type PerguntaCowbellEcra = { id: string; lote_id?: string | null; produto?: string | null; enunciado?: string | null; opcoes_json?: string | null; ordem?: number | null; ativa?: boolean | null };

/** Quantas opções tem a pergunta (JSON inválido ⇒ 0). */
export function contarOpcoesCowbell(bruto: string | null | undefined): number {
  try {
    const v: unknown = JSON.parse(String(bruto ?? '[]')); // tipo-unknown: JSON guardado, validado a seguir
    return Array.isArray(v) ? v.length : 0;
  } catch { return 0; }
}

/** Ativas primeiro; depois lote e ordem. */
export function ordenarPerguntasCowbell<T extends PerguntaCowbellEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.ativa === false) - Number(b.ativa === false)
    || (a.lote_id ?? '').localeCompare(b.lote_id ?? '')
    || (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

export function resumoDePerguntasCowbell(lista: readonly PerguntaCowbellEcra[]): { ativas: number; inativas: number; lotes: number } {
  const ativas = lista.filter((p) => p.ativa !== false);
  return { ativas: ativas.length, inativas: lista.length - ativas.length, lotes: new Set(ativas.map((p) => p.lote_id ?? '')).size };
}
