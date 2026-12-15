/** Regras puras do ecrã do Banco de perguntas da pesquisa (só a gestão grava; isto só ordena e resume). */

export type PerguntaBancoEcra = { id: string; enunciado?: string | null; funcao_alvo?: string | null; bloco?: number | null; dia_semana?: number | null; ordem?: number | null; ativo?: boolean | null; tipo_resposta?: string | null };

export const ROTULO_FUNCAO_PERGUNTA: Record<string, string> = { ESCRITORIO_GESTAO: 'Escritório e gestão', SUPERVISOR: 'Supervisão', CAMPO: 'Campo', CONSUMIDOR: 'Consumidor', COORDENADOR: 'Coordenação' };
export const ROTULO_TIPO_RESPOSTA: Record<string, string> = { TEXTO: 'Texto', LOJA: 'Loja', OPCAO: 'Opção' };

/** Ativas primeiro; depois função, bloco e ordem. */
export function ordenarBancoPerguntas<T extends PerguntaBancoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.ativo === false) - Number(b.ativo === false)
    || (a.funcao_alvo ?? '').localeCompare(b.funcao_alvo ?? '')
    || (Number(a.bloco) || 1) - (Number(b.bloco) || 1)
    || (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

export function resumoDoBancoPerguntas(lista: readonly PerguntaBancoEcra[]): { ativas: number; inativas: number; porFuncao: Record<string, number> } {
  const porFuncao: Record<string, number> = {};
  for (const p of lista) if (p.ativo !== false) porFuncao[p.funcao_alvo ?? 'SEM_FUNCAO'] = (porFuncao[p.funcao_alvo ?? 'SEM_FUNCAO'] ?? 0) + 1;
  return { ativas: lista.filter((p) => p.ativo !== false).length, inativas: lista.filter((p) => p.ativo === false).length, porFuncao };
}
