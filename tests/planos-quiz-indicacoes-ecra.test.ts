// T46i+T48f+T48g — regras puras dos ecrãs de Planos de ação da pesquisa, Tentativas de quiz e Indicações de treinamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPlanosPesquisa, planoEmAtraso, resumoDePlanosPesquisa } from '../src/modulos/campo/planos-pesquisa-ecra.ts';
import { ordenarTentativasQuiz, resumoDeTentativasQuiz } from '../src/modulos/campo/tentativas-quiz-ecra.ts';
import { ordenarIndicacoes, resumoDeIndicacoes } from '../src/modulos/campo/indicacoes-treinamento-ecra.ts';

test('planos da pesquisa: por concluir, prioridade e prazo; atraso só se não concluído', () => {
  const p = [
    { id: '1', status: 'CONCLUIDO', prioridade: 'ALTA', prazo: '2026-12-01' },
    { id: '2', status: 'ABERTO', prioridade: 'BAIXA', prazo: '2026-12-10' },
    { id: '3', status: 'EM_CURSO', prioridade: 'ALTA', prazo: '2026-12-20' },
    { id: '4', status: 'ABERTO', prioridade: 'ALTA', prazo: '2026-12-12' },
  ];
  assert.deepEqual(ordenarPlanosPesquisa(p).map((x) => x.id), ['4', '3', '2', '1']);
  assert.equal(planoEmAtraso(p[0]!, '2026-12-15'), false);
  assert.equal(planoEmAtraso(p[1]!, '2026-12-15'), true);
  assert.deepEqual(resumoDePlanosPesquisa(p, '2026-12-15'), { abertos: 2, emCurso: 1, concluidos: 1, emAtraso: 2 });
});

test('tentativas de quiz: reprovadas primeiro; nota média arredondada', () => {
  const t = [
    { id: '1', aprovado: 'SIM', score: 90, data_hora: '2026-12-10T10:00' },
    { id: '2', aprovado: 'NAO', score: 50, data_hora: '2026-12-09T10:00' },
    { id: '3', aprovado: 'NAO', score: 60, data_hora: '2026-12-11T10:00' },
  ];
  assert.deepEqual(ordenarTentativasQuiz(t).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeTentativasQuiz(t), { total: 3, aprovadas: 1, reprovadas: 2, notaMedia: 67 });
  assert.deepEqual(resumoDeTentativasQuiz([]), { total: 0, aprovadas: 0, reprovadas: 0, notaMedia: 0 });
});

test('indicações de treinamento: por ver primeiro, mais recente à frente', () => {
  const i = [
    { id: '1', visto: true, data_hora: '2026-12-12' },
    { id: '2', visto: false, data_hora: '2026-12-01' },
    { id: '3', visto: null, data_hora: '2026-12-05' },
  ];
  assert.deepEqual(ordenarIndicacoes(i).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeIndicacoes(i), { total: 3, porVer: 2, vistas: 1 });
});
