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

export type PerguntaParaResponder = { id: string; enunciado: string; opcoes: string[]; ordem: number };

/** Perguntas ativas de um treinamento para quem vai responder: só id, enunciado, opções e ordem (nunca a resposta correta nem a explicação). */
// tipo-unknown: linhas genéricas do armazenamento, lidas só pelos campos da regra
export function perguntasParaResponder(linhas: Record<string, unknown>[], treinamentoId: string): PerguntaParaResponder[] {
  const out: PerguntaParaResponder[] = [];
  for (const r of linhas) {
    if (r.arquivado || !r.ativa || r.treinamento_id !== treinamentoId) continue;
    let v: unknown; // tipo-unknown: JSON gravado pela gestão, validado a seguir
    try { v = JSON.parse(String(r.opcoes_json)); } catch { continue; }
    if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) continue;
    out.push({ id: String(r.id), enunciado: String(r.enunciado ?? ''), opcoes: v as string[], ordem: Number(r.ordem) || 0 });
  }
  return out.sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
}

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

/** Pontos do quiz de formação (TentativaQuizCampo do Base44): só na 1.ª aprovação da pessoa no treinamento; min(máximo da regra, pontos do treinamento) × nota/100. */
export const PONTOS_TREINAMENTO_PADRAO = 20;
export function pontosQuizTreinamento(aprovado: boolean, jaAprovado: boolean, score: number, pontosMax: number, pontosTreinamento: number = PONTOS_TREINAMENTO_PADRAO): number {
  if (!aprovado || jaAprovado) return 0;
  return Math.round(Math.min(Math.max(0, pontosMax), Math.max(0, pontosTreinamento)) * (score / 100));
}

// ---- Quiz de produtos Cowbell (réplica de PerguntaQuizCowbell/TentativaQuizCowbell; função treinamentoProdutosCowbell do Base44) ----
export const NOTA_MINIMA_COWBELL = 80;
export const PONTOS_MAX_COWBELL = 20;
export const PERGUNTAS_POR_LOTE_COWBELL = 5;
export const OPCOES_COWBELL = 4;

/** Erros de uma pergunta Cowbell: enunciado ≤800, exatamente 4 opções não vazias (≤300), resposta 0 a 3. */
export function errosPerguntaCowbell(o: { enunciado: string; opcoes: string[] | null; respostaCorreta: number }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!o.enunciado.trim()) erros.enunciado = 'Escreva a pergunta.';
  else if (o.enunciado.trim().length > 800) erros.enunciado = 'A pergunta pode ter até 800 letras.';
  if (!o.opcoes || o.opcoes.length !== OPCOES_COWBELL) erros.opcoes = `Indique exatamente ${OPCOES_COWBELL} opções.`;
  else if (o.opcoes.some((x) => !x.trim() || x.trim().length > 300)) erros.opcoes = 'Cada opção tem de ter texto, até 300 letras.';
  if (!Number.isInteger(o.respostaCorreta) || o.respostaCorreta < 0 || o.respostaCorreta >= OPCOES_COWBELL) erros.resposta_correta = 'A resposta correta tem de ser de 0 a 3.';
  return erros;
}

/** Lê a lista de respostas [n, n, n, n, n] (inteiros 0 a 3, uma por pergunta, por ordem); outra forma ⇒ null. */
// tipo-unknown: JSON vindo do cliente, validado dentro da função
export function lerRespostasCowbell(bruto: unknown): number[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  if (!Array.isArray(v) || v.length !== PERGUNTAS_POR_LOTE_COWBELL) return null;
  return v.every((x) => Number.isInteger(x) && x >= 0 && x < OPCOES_COWBELL) ? (v as number[]) : null;
}

export type ResultadoCowbell = { acertos: number; total: number; score: number; aprovado: boolean; pontos: number };

/** Corrige um lote (respostas pela ordem das perguntas). Pontos = máximo (20 por omissão, `pontos_quiz_max` da regra) × nota/100 só na primeira aprovação da pessoa. */
export function corrigirCowbell(respostasCorretas: number[], respostas: number[], jaAprovado: boolean, pontosMax: number = PONTOS_MAX_COWBELL): { resultado: ResultadoCowbell } | { erro: string } {
  if (respostasCorretas.length !== PERGUNTAS_POR_LOTE_COWBELL) return { erro: `O lote tem de ter ${PERGUNTAS_POR_LOTE_COWBELL} perguntas ativas.` };
  if (respostas.length !== respostasCorretas.length) return { erro: `O quiz precisa de ${PERGUNTAS_POR_LOTE_COWBELL} respostas.` };
  const acertos = respostas.filter((r, i) => r === respostasCorretas[i]).length;
  const total = respostasCorretas.length;
  const score = Math.round((acertos * 100) / total);
  const aprovado = score >= NOTA_MINIMA_COWBELL;
  return { resultado: { acertos, total, score, aprovado, pontos: aprovado && !jaAprovado ? Math.round(pontosMax * (score / 100)) : 0 } };
}

// ---- Quiz Café Angola (réplica de PerguntaQuizCafeAngola/TentativaQuizCafeAngola; função treinamentoCafeAngola do Base44) ----
export const NOTA_MINIMA_CAFE = 70;
export const PONTOS_MAX_CAFE = 20;
export const PERGUNTAS_POR_LOTE_CAFE = 10;

/** Lê a lista de 10 respostas (inteiros 0 a 3, por ordem das perguntas); outra forma ⇒ null. */
// tipo-unknown: JSON vindo do cliente, validado dentro da função
export function lerRespostasCafe(bruto: unknown): number[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  if (!Array.isArray(v) || v.length !== PERGUNTAS_POR_LOTE_CAFE) return null;
  return v.every((x) => Number.isInteger(x) && x >= 0 && x < OPCOES_COWBELL) ? (v as number[]) : null;
}

/** Corrige um lote de 10: nota = acertos × 10 (aprovado ≥ 70 %); pontos = 20 × nota/100 só na primeira aprovação da pessoa. */
export function corrigirCafe(respostasCorretas: number[], respostas: number[], jaAprovado: boolean): { resultado: ResultadoCowbell } | { erro: string } {
  if (respostasCorretas.length !== PERGUNTAS_POR_LOTE_CAFE) return { erro: `O lote tem de ter ${PERGUNTAS_POR_LOTE_CAFE} perguntas ativas.` };
  if (respostas.length !== respostasCorretas.length) return { erro: `O quiz precisa de ${PERGUNTAS_POR_LOTE_CAFE} respostas.` };
  const acertos = respostas.filter((r, i) => r === respostasCorretas[i]).length;
  const score = Math.round(acertos * 10);
  const aprovado = score >= NOTA_MINIMA_CAFE;
  return { resultado: { acertos, total: PERGUNTAS_POR_LOTE_CAFE, score, aprovado, pontos: aprovado && !jaAprovado ? Math.round(PONTOS_MAX_CAFE * (score / 100)) : 0 } };
}
