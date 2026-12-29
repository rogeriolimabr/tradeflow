// T58s — regras puras do ecrã de auditoria de edições.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarOperacoes, ordenarRegistos, resumoDaAuditoria, totalDaLista, totaisOperacoes } from '../src/modulos/crm/auditoria-ecra.ts';

const ops = [
  { id: 'a', estado: 'CONFIRMADA', criado_em: '2026-12-03' },
  { id: 'b', estado: 'PENDENTE', criado_em: '2026-12-01' },
  { id: 'c', estado: 'MANUAL', criado_em: '2026-12-02' },
  { id: 'd', estado: 'MANUAL', criado_em: '2026-12-04' },
  { id: 'e', estado: 'MANUAL', criado_em: '2026-12-05', arquivado: true },
];
const regs = [
  { id: 'r1', entidade: 'Campanha', data_hora: '2026-12-01T10:00:00Z' },
  { id: 'r2', entidade: 'Despesa', data_hora: '2026-12-03T10:00:00Z' },
  { id: 'r3', entidade: 'Campanha', data_hora: '2026-12-02T10:00:00Z' },
  { id: 'r4', entidade: 'Campanha', data_hora: '2026-12-09T10:00:00Z', arquivado: true },
  { id: 'r5' },
];

test('operações: revisão manual, pendentes, confirmadas; mais recente primeiro; sem arquivadas', () => {
  assert.deepEqual(ordenarOperacoes(ops).map((o) => o.id), ['d', 'c', 'b', 'a']);
});

test('registos: do mais recente para o mais antigo, sem arquivados', () => {
  assert.deepEqual(ordenarRegistos(regs).map((r) => r.id), ['r2', 'r3', 'r1', 'r5']);
});

test('resumo: por entidade (maior primeiro) e operações por estado', () => {
  const r = resumoDaAuditoria(regs, ops);
  assert.equal(r.registos, 4);
  assert.deepEqual(r.porEntidade, [{ entidade: 'Campanha', total: 2 }, { entidade: 'Despesa', total: 1 }, { entidade: 'Sem entidade', total: 1 }]);
  assert.deepEqual([r.manuais, r.pendentes, r.confirmadas], [2, 1, 1]);
});

test('listas vazias não rebentam', () => {
  const r = resumoDaAuditoria([], []);
  assert.deepEqual([r.registos, r.manuais, r.pendentes, r.confirmadas, r.porEntidade.length], [0, 0, 0, 0, 0]);
});

test('totais por estado vêm do total do servidor, não da página (edições antigas por rever contam)', () => {
  assert.equal(totalDaLista({ itens: [{}, {}], total: 150 }), 150);
  assert.equal(totalDaLista({ itens: [{}, {}] }), 2);
  assert.equal(totalDaLista(null), 0);
  assert.deepEqual(totaisOperacoes({ itens: [{}], total: 3 }, { itens: [] }, { itens: [{}], total: 240 }), { manuais: 3, pendentes: 0, confirmadas: 240 });
});
