// T44j — regras puras do ecrã do Diário do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarDiarios, resumoDeDiarios } from '../src/modulos/campo/diario-ecra.ts';

test('diário: sem check-out e dias abertos primeiro, finalizados no fim', () => {
  const o = ordenarDiarios([{ id: '1', status: 'FINALIZADO' }, { id: '2', status: 'RASCUNHO' }, { id: '3', status: 'SEM_CHECKOUT' }, { id: '4', status: 'FECHADO_AUTO' }]);
  assert.deepEqual(o.map((r) => r.id), ['3', '2', '4', '1']);
});

test('diário: no mesmo estado, o dia mais recente primeiro e depois o nome', () => {
  const o = ordenarDiarios([
    { id: '1', status: 'FINALIZADO', data: '2026-12-14', colaborador_nome: 'Ana' }, { id: '2', status: 'FINALIZADO', data: '2026-12-15', colaborador_nome: 'Zita' }, { id: '3', status: 'FINALIZADO', data: '2026-12-15', colaborador_nome: 'Ana' },
  ]);
  assert.deepEqual(o.map((r) => r.id), ['3', '2', '1']);
});

test('diário: resumo conta abertos, sem check-out, fechados e soma só pontos válidos', () => {
  assert.deepEqual(resumoDeDiarios([
    { id: '1', status: 'RASCUNHO' }, { id: '2', status: 'SEM_CHECKOUT', pontos_ganhos: 5 }, { id: '3', status: 'FINALIZADO', pontos_ganhos: 20 }, { id: '4', status: 'FECHADO_AUTO', pontos_ganhos: null },
  ]), { abertos: 1, semCheckout: 1, finalizados: 2, pontos: 25 });
});
