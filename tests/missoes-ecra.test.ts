// T21b — regras puras do ecrã de Missões diárias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarMissoes, resumoDeMissoes } from '../src/modulos/campo/missoes-ecra.ts';

test('missões: correção e pendentes primeiro, concluídas no fim', () => {
  const o = ordenarMissoes([
    { id: '1', titulo: 'A', status: 'CONCLUIDA' }, { id: '2', titulo: 'B', status: 'EM_VALIDACAO' },
    { id: '3', titulo: 'C', status: 'PENDENTE', data: '2026-12-15' }, { id: '4', titulo: 'D', status: 'CORRECAO_SOLICITADA' },
  ]);
  assert.deepEqual(o.map((m) => m.id), ['4', '3', '2', '1']);
});

test('missões: no mesmo estado, por dia e título', () => {
  const o = ordenarMissoes([
    { id: '1', titulo: 'B', status: 'PENDENTE', data: '2026-12-16' }, { id: '2', titulo: 'Z', status: 'PENDENTE', data: '2026-12-15' }, { id: '3', titulo: 'A', status: 'PENDENTE', data: '2026-12-15' },
  ]);
  assert.deepEqual(o.map((m) => m.id), ['3', '2', '1']);
});

test('missões: resumo separa o que falta fazer do que espera validação', () => {
  assert.deepEqual(resumoDeMissoes([
    { id: '1', titulo: 'a', status: 'PENDENTE' }, { id: '2', titulo: 'b', status: 'EM_EXECUCAO' }, { id: '3', titulo: 'c', status: 'EVIDENCIA_ENVIADA' },
    { id: '4', titulo: 'd', status: 'EM_VALIDACAO' }, { id: '5', titulo: 'e', status: 'CONCLUIDA' }, { id: '6', titulo: 'f', status: 'CORRECAO_SOLICITADA' },
  ]), { porFazer: 3, porValidar: 2, concluidas: 1 });
});
