// T28b — regras puras do ecrã de Falhas de stock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarFalhas, porResolver, resumoDeFalhas } from '../src/modulos/campo/falhas-ecra.ts';

test('falhas: permanentes primeiro, depois pendentes, resolvidas no fim', () => {
  const o = ordenarFalhas([
    { id: '1', resolvido: true, data_hora: '2026-12-15' },
    { id: '2', status_sincronizacao: 'PENDENTE', data_hora: '2026-12-14' },
    { id: '3', status_sincronizacao: 'FALHA_PERMANENTE', data_hora: '2026-12-10' },
    { id: '4', status_sincronizacao: 'PENDENTE', data_hora: '2026-12-15' },
  ]);
  assert.deepEqual(o.map((f) => f.id), ['3', '4', '2', '1']);
});

test('falhas: por resolver é o que não está resolvido', () => {
  assert.equal(porResolver({ resolvido: false }), true);
  assert.equal(porResolver({ resolvido: null }), true);
  assert.equal(porResolver({ resolvido: true }), false);
});

test('falhas: resumo conta permanentes só entre as por resolver', () => {
  assert.deepEqual(resumoDeFalhas([
    { id: '1', status_sincronizacao: 'FALHA_PERMANENTE', resolvido: false },
    { id: '2', status_sincronizacao: 'FALHA_PERMANENTE', resolvido: true },
    { id: '3', status_sincronizacao: 'PENDENTE', resolvido: false },
  ]), { porResolver: 2, permanentes: 1, resolvidas: 1 });
});
