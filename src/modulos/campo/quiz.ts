// Regras puras do quiz de formação do campo (réplica de PerguntaQuizCampo/TentativaQuizCampo do Base44). Não lê nem grava nada.

/** Nota mínima para passar (70 %, como o quiz da formação). */
export const NOTA_MINIMA_QUIZ_CAMPO = 70;
export const MIN_OPCOES = 2;
export const MAX_OPCOES = 6;

/** Erros por campo de uma pergunta: enunciado, 2 a 6 opções distintas e não vazias, resposta correta = posição de uma opção. */
export function errosPergunta(o: { enunciado: string; opcoes: string[] | null; respostaCorreta: number }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!o.enunciado.trim()) erros.enunciado = 'Escreva a pergunta.';
  if (!o.opcoes) { erros.opcoes = 'As opções têm de ser uma lista de textos.'; return erros; }
  const limpas = o.opcoes.map((x) => x.trim());
  if (limpas.length < MIN_OPCOES || limpas.length > MAX_OPCOES) erros.opcoes = `Indique de ${MIN_OPCOES} a ${MAX_OPCOES} opções.`;
  else if (limpas.some((x) => !x)) erros.opcoes = 'Nenhuma opção pode ficar vazia.';
  else if (new Set(limpas.map((x) => x.toLowerCase())).size !== limpas.length) erros.opcoes = 'As opções não podem repetir-se.';
  if (!Number.isInteger(o.respostaCorreta) || o.respostaCorreta < 0 || o.respostaCorreta >= limpas.length) erros.resposta_correta = 'A resposta correta tem de ser uma das opções.';
  return erros;
}

export type RespostaQuiz = { pergunta_id: string; escolha: number };
export type PerguntaCorrecao = { id: string; resposta_correta: number; versao: number };
export type ResultadoQuiz = { acertos: number; total: number; score: number; aprovado: boolean; quizVersao: number };

/** Lê a lista de respostas [{pergunta_id, escolha}]; qualquer outra forma ⇒ null. */
// tipo-unknown: JSON vindo do cliente, validado dentro da função
export function lerRespostasQuiz(bruto: unknown): RespostaQuiz[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; } // tipo-unknown: JSON vindo do cliente, validado a seguir
  if (!Array.isArray(v)) return null;
  const out: RespostaQuiz[] = [];
  for (const x of v as unknown[]) { // tipo-unknown: itens do JSON do cliente
    if (!x || typeof x !== 'object') return null;
    const r = x as Record<string, unknown>; // tipo-unknown: objeto do JSON do cliente
    if (typeof r.pergunta_id !== 'string' || typeof r.escolha !== 'number' || !Number.isInteger(r.escolha)) return null;
    out.push({ pergunta_id: r.pergunta_id, escolha: r.escolha });
  }
  return out;
}

/** Corrige a tentativa: tem de haver exatamente uma resposta por pergunta, sem repetidas nem desconhecidas. Devolve o resultado ou o erro. */
export function corrigirQuiz(perguntas: PerguntaCorrecao[], respostas: RespostaQuiz[]): { resultado: ResultadoQuiz } | { erro: string } {
  if (!perguntas.length) return { erro: 'Este treinamento ainda não tem perguntas.' };
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  const vistas = new Set<string>();
  let acertos = 0;
  for (const r of respostas) {
    const p = porId.get(r.pergunta_id);
    if (!p) return { erro: 'Há uma resposta a uma pergunta que não pertence a este quiz.' };
    if (vistas.has(r.pergunta_id)) return { erro: 'Há uma pergunta respondida duas vezes.' };
    vistas.add(r.pergunta_id);
    if (r.escolha === p.resposta_correta) acertos += 1;
  }
  if (vistas.size !== perguntas.length) return { erro: 'Responda a todas as perguntas.' };
  const total = perguntas.length;
  const score = Math.round((acertos / total) * 100);
  return { resultado: { acertos, total, score, aprovado: score >= NOTA_MINIMA_QUIZ_CAMPO, quizVersao: Math.max(...perguntas.map((p) => p.versao)) } };
}
