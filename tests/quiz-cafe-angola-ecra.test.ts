// T48n — regras puras dos ecrãs das Perguntas e Tentativas do quiz Café Angola.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPerguntasCafe, resumoDePerguntasCafe, ordenarTentativasCafe, resumoDeTentativasCafe } from '../src/modulos/campo/quiz-cafe-angola-ecra.ts';

test('perguntas Café Angola: ativas primeiro, depois lote e ordem; lotes distintos só das ativas', () => {
  const p = [
    { id: '1', ativa: false, lote_id: 'a', ordem: 1 },
    { id: '2', ativa: true, lote_id: 'b', ordem: 2 },
    { id: '3', ativa: true, lote_id: 'b', ordem: 1 },
    { id: '4', ativa: true, lote_id: 'a', ordem: 1 },
  ];
  assert.deepEqual(ordenarPerguntasCafe(p).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDePerguntasCafe(p), { ativas: 3, inativas: 1, lotes: 2 });
});

test('tentativas Café Angola: reprovadas primeiro, mais recentes à frente; nota média e pontos', () => {
  const t = [
    { id: '1', aprovado: 'SIM', score: 80, pontos_ganhos: 1600, data_hora: '2026-12-20T10:00:00Z' },
    { id: '2', aprovado: 'NAO', score: 50, pontos_ganhos: 0, data_hora: '2026-12-19T10:00:00Z' },
    { id: '3', aprovado: 'NAO', score: 60, pontos_ganhos: 0, data_hora: '2026-12-21T10:00:00Z' },
  ];
  assert.deepEqual(ordenarTentativasCafe(t).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeTentativasCafe(t), { total: 3, aprovadas: 1, reprovadas: 2, notaMedia: 63, pontos: 1600 });
  assert.deepEqual(resumoDeTentativasCafe([]), { total: 0, aprovadas: 0, reprovadas: 0, notaMedia: 0, pontos: 0 });
});
