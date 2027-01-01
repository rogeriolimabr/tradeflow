/** Regras puras do ecrã das Pesquisas semanais (o servidor garante uma por semana; isto só ordena e resume). */

export type PesquisaSemanalEcra = { id: string; semana?: string | null; titulo?: string | null; subtitulo?: string | null; data_inicio?: string | null; data_fim?: string | null; pontos_por_acerto?: number | null; ativo?: boolean | number | null };

export function pesquisaAtiva(p: PesquisaSemanalEcra): boolean {
  return p.ativo !== false && p.ativo !== 0;
}

/** Ativas primeiro; depois a semana mais recente à frente (2026-W50 antes de 2026-W49). */
export function ordenarPesquisasSemanais<T extends PesquisaSemanalEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(!pesquisaAtiva(a)) - Number(!pesquisaAtiva(b)) || (b.semana ?? '').localeCompare(a.semana ?? ''));
}

export function resumoDePesquisasSemanais(lista: readonly PesquisaSemanalEcra[]): { total: number; ativas: number; inativas: number } {
  const ativas = lista.filter(pesquisaAtiva).length;
  return { total: lista.length, ativas, inativas: lista.length - ativas };
}

/** «10/12 a 16/12» a partir de datas AAAA-MM-DD; sem datas devolve «sem período». */
export function textoPeriodoPesquisa(inicio: string | null | undefined, fim: string | null | undefined): string {
  const f = (d: string | null | undefined) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : null);
  const i = f(inicio);
  const e = f(fim);
  return i && e ? `${i} a ${e}` : i ?? e ?? 'sem período';
}

/** O botão «Semear perguntas» só aparece em pesquisa ativa que ainda não tem perguntas (o servidor volta a travar com 409). */
export function podeSemear(p: PesquisaSemanalEcra, idsComPerguntas: ReadonlySet<string>): boolean {
  return pesquisaAtiva(p) && !idsComPerguntas.has(String(p.id));
}
