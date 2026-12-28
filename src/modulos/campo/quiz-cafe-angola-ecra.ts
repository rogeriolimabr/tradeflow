/** Regras puras dos ecrãs do quiz Café Angola (só leitura; a resposta correta nunca se mostra e a correção vem do servidor). */

export type PerguntaCafeEcra = { id: string; lote_id?: string | null; ordem?: number | null; enunciado?: string | null; ativa?: boolean | null };
export type TentativaCafeEcra = { id: string; pessoa_nome?: string | null; lote_id?: string | null; acertos?: number | null; total?: number | null; score?: number | null; aprovado?: string | null; pontos_ganhos?: number | null; tentativa?: number | null; dia?: string | null; data_hora?: string | null };

const inteiro = (n: number | null | undefined) => (Number.isFinite(Number(n)) ? Math.max(0, Math.trunc(Number(n))) : 0);

/** Ativas primeiro; depois lote e ordem. */
export function ordenarPerguntasCafe<T extends PerguntaCafeEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.ativa === false) - Number(b.ativa === false)
    || (a.lote_id ?? '').localeCompare(b.lote_id ?? '')
    || (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

export function resumoDePerguntasCafe(lista: readonly PerguntaCafeEcra[]): { ativas: number; inativas: number; lotes: number } {
  const ativas = lista.filter((p) => p.ativa !== false);
  return { ativas: ativas.length, inativas: lista.length - ativas.length, lotes: new Set(ativas.map((p) => p.lote_id ?? '')).size };
}

/** Reprovadas primeiro; depois a mais recente à frente. */
export function ordenarTentativasCafe<T extends TentativaCafeEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.aprovado === 'SIM') - Number(b.aprovado === 'SIM')
    || (b.data_hora ?? b.dia ?? '').localeCompare(a.data_hora ?? a.dia ?? ''));
}

export function resumoDeTentativasCafe(lista: readonly TentativaCafeEcra[]): { total: number; aprovadas: number; reprovadas: number; notaMedia: number; pontos: number } {
  const aprovadas = lista.filter((t) => t.aprovado === 'SIM').length;
  const soma = lista.reduce((s, t) => s + Math.min(100, inteiro(t.score)), 0);
  return { total: lista.length, aprovadas, reprovadas: lista.length - aprovadas, notaMedia: lista.length ? Math.round(soma / lista.length) : 0, pontos: lista.reduce((s, t) => s + inteiro(t.pontos_ganhos), 0) };
}
