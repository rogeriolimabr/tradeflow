// Equipa do supervisor (réplica de gerirEquipeSupervisor/atualizar_membro): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { equipaVisivel, planearAtualizacaoMembro, type MembroEquipa } from '../src/modulos/campo/equipa-supervisor.ts';

const m: MembroEquipa[] = [
  { id: 'a', empresa_id: 'e1', supervisor_id: 's1' },
  { id: 'b', empresa_id: 'e1', equipe_id: 'q1' },
  { id: 'c', empresa_id: 'e1', supervisor_id: 's2' },
  { id: 'd', empresa_id: 'e2', supervisor_id: 's1' },
];

test('trava: supervisor só vê quem é seu ou das suas equipas, da própria empresa; gestão vê a empresa toda', () => {
  assert.deepEqual(equipaVisivel(m, 'e1', false, 's1', ['q1']).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(equipaVisivel(m, 'e1', true, null, []).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(equipaVisivel(m, 'e1', false, null, ['q1']), []);
});

test('trava: membro fora da equipa visível é 404; só função PROMOTOR/REPOSITOR e estado ATIVO/INATIVO', () => {
  const v = equipaVisivel(m, 'e1', false, 's1', []);
  assert.deepEqual(planearAtualizacaoMembro(v, 'c', { status: 'ATIVO' }), { ok: false, estado: 404, erro: 'Recurso não disponível.' });
  assert.deepEqual(planearAtualizacaoMembro(v, 'a', { funcao: 'SUPERVISOR' }), { ok: false, estado: 400, erro: 'Função inválida.' });
  assert.deepEqual(planearAtualizacaoMembro(v, 'a', { status: 'X' }), { ok: false, estado: 400, erro: 'Status inválido.' });
  assert.deepEqual(planearAtualizacaoMembro(v, 'a', { funcao: 'REPOSITOR', status: 'INATIVO' }), { ok: true, alteracoes: { funcao: 'REPOSITOR', status: 'INATIVO' } });
});

test('trava: telefone corta aos 40 e loja aos 180 caracteres, com espaços aparados', () => {
  const v = equipaVisivel(m, 'e1', true, null, []);
  const r = planearAtualizacaoMembro(v, 'a', { telefone: ` ${'9'.repeat(50)} `, loja: 'L'.repeat(200) });
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.alteracoes.telefone?.length, 40); assert.equal(r.alteracoes.loja?.length, 180); }
});
