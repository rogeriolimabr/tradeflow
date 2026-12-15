/** Regras puras do ecrã do quiz de formação do campo (o servidor corrige; isto só prepara as respostas e resume as tentativas). */
import { NOTA_MINIMA_QUIZ_CAMPO, type PerguntaParaResponder } from './quiz.ts';

export type EscolhasQuiz = Readonly<Record<string, number>>;
export type TentativaEcra = { treinamento_id: string; score?: number | null; aprovado?: string | null; tentativa?: number | null; acertos?: number | null; total?: number | null };

/** Perguntas por responder (pela ordem do quiz). */
export function perguntasEmFalta(perguntas: readonly PerguntaParaResponder[], escolhas: EscolhasQuiz): PerguntaParaResponder[] {
  return perguntas.filter((p) => {
    const e = escolhas[p.id];
    return e === undefined || !Number.isInteger(e) || e < 0 || e >= p.opcoes.length;
  });
}

/** Só se pode enviar com pelo menos uma pergunta e todas respondidas. */
export const podeEnviarQuiz = (perguntas: readonly PerguntaParaResponder[], escolhas: EscolhasQuiz): boolean =>
  perguntas.length > 0 && perguntasEmFalta(perguntas, escolhas).length === 0;

/** Texto JSON [{pergunta_id, escolha}] pela ordem do quiz, como o servidor espera; null se faltar alguma resposta. */
export function respostasEmJson(perguntas: readonly PerguntaParaResponder[], escolhas: EscolhasQuiz): string | null {
  if (!podeEnviarQuiz(perguntas, escolhas)) return null;
  return JSON.stringify(perguntas.map((p) => ({ pergunta_id: p.id, escolha: escolhas[p.id] ?? 0 })));
}

export type ResumoTreinamento = { tentativas: number; melhorNota: number | null; aprovado: boolean };

/** Resumo das tentativas da pessoa num treinamento: quantas, melhor nota e se já foi aprovada. */
export function resumoDoTreinamento(tentativas: readonly TentativaEcra[], treinamentoId: string): ResumoTreinamento {
  const t = tentativas.filter((x) => x.treinamento_id === treinamentoId);
  const notas = t.map((x) => Number(x.score)).filter((n) => Number.isFinite(n));
  return { tentativas: t.length, melhorNota: notas.length ? Math.max(...notas) : null, aprovado: t.some((x) => x.aprovado === 'SIM') };
}

/** Frase do resultado de uma tentativa acabada de enviar. */
export function mensagemDoResultado(t: TentativaEcra): string {
  const nota = `${t.acertos ?? 0}/${t.total ?? 0} certas (${t.score ?? 0} %)`;
  return t.aprovado === 'SIM' ? `Aprovado: ${nota}.` : `Não passou: ${nota}. Mínimo ${NOTA_MINIMA_QUIZ_CAMPO} %. Pode tentar de novo.`;
}
