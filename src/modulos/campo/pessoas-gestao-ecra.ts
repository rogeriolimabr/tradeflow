/** Regras puras do ecrã das Pessoas da gestão (só a gestão grava; isto só ordena e resume). */

export type PessoaGestaoEcra = { id: string; nome?: string | null; email?: string | null; funcao?: string | null; status?: string | null };

export const ROTULO_FUNCAO_GESTAO: Record<string, string> = { PROMOTORA: 'Promotora', SUPERVISOR: 'Supervisor', COORDENADOR: 'Coordenador', GESTOR: 'Gestor', RESPONSAVEL_AGENCIA: 'Responsável da agência' };
export const ROTULO_ESTADO_PESSOA_GESTAO: Record<string, string> = { ATIVO: 'Ativo', INATIVO: 'Inativo', PENDENTE: 'Pendente' };

const ORDEM_ESTADO: Record<string, number> = { PENDENTE: 0, ATIVO: 1, INATIVO: 2 };

/** Pendentes primeiro (falta tratar), depois ativos, por fim inativos; dentro de cada estado, por nome. */
export function ordenarPessoasGestao<T extends PessoaGestaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (ORDEM_ESTADO[a.status ?? ''] ?? 3) - (ORDEM_ESTADO[b.status ?? ''] ?? 3) || (a.nome ?? '').localeCompare(b.nome ?? '', 'pt'));
}

export function resumoDePessoasGestao(lista: readonly PessoaGestaoEcra[]): { pendentes: number; ativas: number; inativas: number; porFuncao: Record<string, number> } {
  const porFuncao: Record<string, number> = {};
  for (const p of lista) if (p.status === 'ATIVO') porFuncao[p.funcao ?? '—'] = (porFuncao[p.funcao ?? '—'] ?? 0) + 1;
  return { pendentes: lista.filter((p) => p.status === 'PENDENTE').length, ativas: lista.filter((p) => p.status === 'ATIVO').length, inativas: lista.filter((p) => p.status === 'INATIVO').length, porFuncao };
}
