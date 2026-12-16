/** Regras puras do ecrã de Tentativas do quiz Cowbell (o servidor corrige e calcula a nota; isto só ordena e resume). */

export type TentativaCowbellEcra = { id: string; lote_id?: string | null; pessoa_nome?: string | null; colaborador_id?: string | null; acertos?: number | null; total?: number | null; score?: number | null; aprovado?: string | null; pontos_ganhos?: number | null; tentativa?: number | null; dia?: string | null; data_hora?: string | null };

const inteiro = (n: number | null | undefined) => (Number.isFinite(Number(n)) ? Math.max(0, Math.trunc(Number(n))) : 0);

/** Reprovadas primeiro (precisam de atenção); depois a mais recente à frente. */
export function ordenarTentativasCowbell<T extends TentativaCowbellEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.aprovado === 'SIM') - Number(b.aprovado === 'SIM')
    || (b.data_hora ?? b.dia ?? '').localeCompare(a.data_hora ?? a.dia ?? ''));
}

export function resumoDeTentativasCowbell(lista: readonly TentativaCowbellEcra[]): { total: number; aprovadas: number; reprovadas: number; notaMedia: number; pontos: number } {
  const aprovadas = lista.filter((t) => t.aprovado === 'SIM').length;
  const soma = lista.reduce((s, t) => s + Math.min(100, inteiro(t.score)), 0);
  return { total: lista.length, aprovadas, reprovadas: lista.length - aprovadas, notaMedia: lista.length ? Math.round(soma / lista.length) : 0, pontos: lista.reduce((s, t) => s + inteiro(t.pontos_ganhos), 0) };
}
