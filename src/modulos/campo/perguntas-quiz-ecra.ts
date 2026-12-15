/** Regras puras do ecrã das Perguntas dos quizzes (só leitura; a resposta correta nunca se mostra aqui). */

export type PerguntaQuizEcra = { id: string; treinamento_id?: string | null; enunciado?: string | null; opcoes_json?: string | null; ordem?: number | null; ativa?: boolean | null; versao_quiz?: number | null };

/** Quantas opções tem a pergunta (JSON inválido ⇒ 0). */
export function contarOpcoesQuiz(bruto: string | null | undefined): number {
  try {
    const v: unknown = JSON.parse(String(bruto ?? '[]')); // tipo-unknown: JSON guardado, validado a seguir
    return Array.isArray(v) ? v.length : 0;
  } catch { return 0; }
}

/** Ativas primeiro; depois treinamento e ordem. */
export function ordenarPerguntasQuiz<T extends PerguntaQuizEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(a.ativa === false) - Number(b.ativa === false)
    || (a.treinamento_id ?? '').localeCompare(b.treinamento_id ?? '')
    || (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

export function resumoDePerguntasQuiz(lista: readonly PerguntaQuizEcra[]): { ativas: number; inativas: number; treinamentos: number } {
  const ativas = lista.filter((p) => p.ativa !== false);
  return { ativas: ativas.length, inativas: lista.length - ativas.length, treinamentos: new Set(ativas.map((p) => p.treinamento_id ?? '')).size };
}
