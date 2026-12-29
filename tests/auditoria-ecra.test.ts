// T58t — regras puras do ecrã do registo de auditoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contarOperacoes, ordenarAuditoria, ordenarOperacoes, rotuloEntidade } from '../src/modulos/crm/auditoria-ecra.ts';

test('auditoria: mais recente primeiro, sem data no fim, sem arquivados, filtro por entidade', () => {
  const regs = [
    { id: 'a', entidade: 'Campanha', data_hora: '2026-12-01T10:00:00Z' },
    { id: 'b', entidade: 'Despesa', data_hora: '2026-12-03T10:00:00Z' },
    { id: 'c', entidade: 'Campanha' },
    { id: 'd', entidade: 'Campanha', data_hora: '2026-12-02T10:00:00Z', arquivado: true },
    { id: 'e', entidade: 'Campanha', data_hora: '2026-12-02T09:00:00Z' },
  ];
  assert.deepEqual(ordenarAuditoria(regs).map((r) => r.id), ['b', 'e', 'a', 'c']);
  assert.deepEqual(ordenarAuditoria(regs, 'Campanha').map((r) => r.id), ['e', 'a', 'c']);
});

test('operações: revisão manual, pendentes, confirmadas; contagem por estado', () => {
  const ops = [
    { id: '1', estado: 'CONFIRMADA' }, { id: '2', estado: 'PENDENTE' }, { id: '3', estado: 'MANUAL' },
    { id: '4', estado: 'XPTO' }, { id: '5', estado: 'MANUAL', arquivado: true },
  ];
  assert.deepEqual(ordenarOperacoes(ops).map((o) => o.id), ['3', '2', '1', '4']);
  assert.deepEqual(contarOperacoes(ops), { manuais: 1, pendentes: 1, confirmadas: 1 });
});

test('rótulo da entidade: conhecida, desconhecida e vazia', () => {
  assert.equal(rotuloEntidade('Publicacao'), 'Publicação');
  assert.equal(rotuloEntidade('Outra'), 'Outra');
  assert.equal(rotuloEntidade(null), 'Registo');
});
