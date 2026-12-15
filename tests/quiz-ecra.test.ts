// T48 — regras puras do ecrã do quiz do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemDoResultado, perguntasEmFalta, podeEnviarQuiz, respostasEmJson, resumoDoTreinamento } from '../src/modulos/campo/quiz-ecra.ts';

const P = [
  { id: 'a', enunciado: 'A?', opcoes: ['x', 'y'], ordem: 1 },
  { id: 'b', enunciado: 'B?', opcoes: ['x', 'y', 'z'], ordem: 2 },
];

test('só envia com todas respondidas e escolha dentro das opções', () => {
  assert.equal(podeEnviarQuiz([], {}), false);
  assert.equal(podeEnviarQuiz(P, { a: 0 }), false);
  assert.deepEqual(perguntasEmFalta(P, { a: 0, b: 3 }).map((p) => p.id), ['b']);
  assert.equal(podeEnviarQuiz(P, { a: 1, b: 2 }), true);
});

test('o JSON segue a ordem do quiz e não existe sem respostas completas', () => {
  assert.equal(respostasEmJson(P, { a: 1 }), null);
  assert.deepEqual(JSON.parse(respostasEmJson(P, { b: 0, a: 1 }) ?? 'null'), [{ pergunta_id: 'a', escolha: 1 }, { pergunta_id: 'b', escolha: 0 }]);
});

test('resumo: conta só o treinamento pedido, melhor nota e aprovação', () => {
  const t = [
    { treinamento_id: 't1', score: 40, aprovado: 'NAO' },
    { treinamento_id: 't1', score: 80, aprovado: 'SIM' },
    { treinamento_id: 't2', score: 100, aprovado: 'SIM' },
  ];
  assert.deepEqual(resumoDoTreinamento(t, 't1'), { tentativas: 2, melhorNota: 80, aprovado: true });
  assert.deepEqual(resumoDoTreinamento(t, 't9'), { tentativas: 0, melhorNota: null, aprovado: false });
});

test('mensagem do resultado indica o mínimo quando reprova', () => {
  assert.match(mensagemDoResultado({ treinamento_id: 't', acertos: 4, total: 5, score: 80, aprovado: 'SIM' }), /^Aprovado: 4\/5/);
  assert.match(mensagemDoResultado({ treinamento_id: 't', acertos: 1, total: 5, score: 20, aprovado: 'NAO' }), /Mínimo 70 %/);
});
