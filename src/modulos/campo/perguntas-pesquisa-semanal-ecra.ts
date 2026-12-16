/** Regras puras do ecrã das Perguntas da pesquisa semanal (só leitura; o servidor decide semana e rotação). */

export type PerguntaSemanalEcra = { id: string; pesquisa_id?: string | null; semana?: string | null; ordem?: number | null; tipo?: string | null; tema?: string | null; enunciado?: string | null; funcao_alvo?: string | null; bloco?: number | null; versao_pergunta?: string | null };

/** Versão «atual» (ou sem versão) é a que entra na rotação. */
export const naRotacao = (p: PerguntaSemanalEcra): boolean => !p.versao_pergunta || p.versao_pergunta === 'atual';

/** Na rotação primeiro; depois a semana mais recente, o bloco e a ordem. */
export function ordenarPerguntasSemanais<T extends PerguntaSemanalEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(!naRotacao(a)) - Number(!naRotacao(b))
    || (b.semana ?? '').localeCompare(a.semana ?? '')
    || (Number(a.bloco) || 0) - (Number(b.bloco) || 0)
    || (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

export function resumoDePerguntasSemanais(lista: readonly PerguntaSemanalEcra[]): { naRotacao: number; historico: number; porFuncao: Record<string, number> } {
  const atuais = lista.filter(naRotacao);
  const porFuncao: Record<string, number> = {};
  for (const p of atuais) { const f = p.funcao_alvo ?? 'SEM_FUNCAO'; porFuncao[f] = (porFuncao[f] ?? 0) + 1; }
  return { naRotacao: atuais.length, historico: lista.length - atuais.length, porFuncao };
}
