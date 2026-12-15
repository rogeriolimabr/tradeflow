/** Regras puras do ecrã de Missões diárias do campo (o servidor decide quem vê o quê e valida a evidência; isto só ordena e resume). */

export type MissaoEcra = { id: string; titulo: string; status: string; data?: string | null; foco?: string | null; loja_nome?: string | null; exige_evidencia?: boolean | null };

export const ROTULO_ESTADO_MISSAO: Record<string, string> = {
  PENDENTE: 'Pendente', EM_EXECUCAO: 'Em execução', EVIDENCIA_ENVIADA: 'Evidência enviada', EM_VALIDACAO: 'Em validação', CONCLUIDA: 'Concluída', CORRECAO_SOLICITADA: 'Correção pedida',
};

const PESO: Record<string, number> = { CORRECAO_SOLICITADA: 0, PENDENTE: 1, EM_EXECUCAO: 2, EVIDENCIA_ENVIADA: 3, EM_VALIDACAO: 4, CONCLUIDA: 5 };

/** O que pede ação de quem executa primeiro (correção, pendente, em execução), depois o que espera validação; concluídas no fim; por dia e título. */
export function ordenarMissoes<T extends MissaoEcra>(missoes: readonly T[]): T[] {
  return [...missoes].sort((a, b) => (PESO[a.status] ?? 9) - (PESO[b.status] ?? 9) || (a.data ?? '9999').localeCompare(b.data ?? '9999') || a.titulo.localeCompare(b.titulo, 'pt'));
}

/** Por fazer = ainda nas mãos de quem executa; por validar = nas mãos da supervisão. */
export function resumoDeMissoes(missoes: readonly MissaoEcra[]): { porFazer: number; porValidar: number; concluidas: number } {
  const n = (...s: string[]) => missoes.filter((m) => s.includes(m.status)).length;
  return { porFazer: n('PENDENTE', 'EM_EXECUCAO', 'CORRECAO_SOLICITADA'), porValidar: n('EVIDENCIA_ENVIADA', 'EM_VALIDACAO'), concluidas: n('CONCLUIDA') };
}
