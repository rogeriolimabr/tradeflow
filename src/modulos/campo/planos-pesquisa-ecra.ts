/** Regras puras do ecrã de Planos de ação da pesquisa (o servidor fixa a origem; isto só ordena e resume). */

export type PlanoPesquisaEcra = { id: string; titulo?: string | null; semana?: string | null; responsavel_nome?: string | null; prazo?: string | null; prioridade?: string | null; status?: string | null };

export const ROTULO_PRIORIDADE_PLANO: Record<string, string> = { ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
export const ROTULO_ESTADO_PLANO: Record<string, string> = { ABERTO: 'Aberto', EM_CURSO: 'Em curso', CONCLUIDO: 'Concluído' };

const PESO_PRIORIDADE: Record<string, number> = { ALTA: 0, MEDIA: 1, BAIXA: 2 };

/** Não concluído e com prazo anterior ao dia dado (AAAA-MM-DD). */
export function planoEmAtraso(p: PlanoPesquisaEcra, hoje: string): boolean {
  return p.status !== 'CONCLUIDO' && !!p.prazo && p.prazo.slice(0, 10) < hoje;
}

/** Por concluir primeiro; depois prioridade (alta à frente) e prazo mais próximo. */
export function ordenarPlanosPesquisa<T extends PlanoPesquisaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.status === 'CONCLUIDO') - Number(b.status === 'CONCLUIDO')
    || (PESO_PRIORIDADE[a.prioridade ?? ''] ?? 1) - (PESO_PRIORIDADE[b.prioridade ?? ''] ?? 1)
    || (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'));
}

export function resumoDePlanosPesquisa(lista: readonly PlanoPesquisaEcra[], hoje: string): { abertos: number; emCurso: number; concluidos: number; emAtraso: number } {
  return {
    abertos: lista.filter((p) => p.status !== 'EM_CURSO' && p.status !== 'CONCLUIDO').length,
    emCurso: lista.filter((p) => p.status === 'EM_CURSO').length,
    concluidos: lista.filter((p) => p.status === 'CONCLUIDO').length,
    emAtraso: lista.filter((p) => planoEmAtraso(p, hoje)).length,
  };
}
