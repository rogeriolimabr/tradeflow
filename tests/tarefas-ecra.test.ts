// T44i — regras puras do ecrã de Tarefas e pedidos de material.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPedidos, ordenarTarefas, quantidadeComUnidade, resumoDePedidos, resumoDeTarefas } from '../src/modulos/campo/tarefas-ecra.ts';

test('tarefas: pendentes antes das concluídas, por dia e prazo', () => {
  const o = ordenarTarefas([
    { id: '1', tarefa: 'B', status: 'CONCLUIDA', data: '2026-12-10' },
    { id: '2', tarefa: 'C', status: 'PENDENTE', data: '2026-12-12', prazo: '15:00' },
    { id: '3', tarefa: 'A', status: 'PENDENTE', data: '2026-12-12', prazo: '09:00' },
    { id: '4', tarefa: 'D', status: 'PENDENTE', data: '2026-12-11' },
  ]);
  assert.deepEqual(o.map((t) => t.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDeTarefas(o), { pendentes: 3, concluidas: 1 });
});

test('pedidos de material: por decidir, depois por atender, depois decididos; mais recente primeiro', () => {
  const o = ordenarPedidos([
    { id: '1', material_nome: 'Cartaz', status: 'ATENDIDO', data: '2026-12-14' },
    { id: '2', material_nome: 'Avental', status: 'APROVADO', data: '2026-12-13' },
    { id: '3', material_nome: 'Caneta', status: 'PENDENTE', data: '2026-12-10' },
    { id: '4', material_nome: 'Bloco', status: 'PENDENTE', data: '2026-12-12' },
    { id: '5', material_nome: 'Mesa', status: 'REJEITADO', data: '2026-12-15' },
  ]);
  assert.deepEqual(o.map((p) => p.id), ['4', '3', '2', '5', '1']);
  assert.deepEqual(resumoDePedidos(o), { porDecidir: 2, porAtender: 1 });
});

test('quantidade com unidade', () => {
  assert.equal(quantidadeComUnidade({ quantidade: 3, unidade: 'un' }), '3 un');
  assert.equal(quantidadeComUnidade({ quantidade: 2, unidade: ' ' }), '2');
  assert.equal(quantidadeComUnidade({ quantidade: null, unidade: 'un' }), '—');
});
