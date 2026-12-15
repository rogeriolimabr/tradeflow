// T43q — regras puras do ecrã dos pedidos de correção de cupão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { descreverCorrecao, ordenarCorrecoesCupao, resumoDeCorrecoesCupao } from '../src/modulos/campo/correcoes-cupao-ecra.ts';

const dados = [
  { id: '1', status: 'APROVADO', solicitado_em: '2026-12-10T10:00:00Z', numero_novo: '11111' },
  { id: '2', status: 'PENDENTE', solicitado_em: '2026-12-14T10:00:00Z', numero_novo: '22222' },
  { id: '3', status: 'PENDENTE', solicitado_em: '2026-12-12T10:00:00Z' },
  { id: '4', status: 'RECUSADO', solicitado_em: '2026-12-13T10:00:00Z', numero_novo: '33333' },
];

test('correções de cupão: pendentes mais antigos primeiro, depois os decididos mais recentes', () => {
  assert.deepEqual(ordenarCorrecoesCupao(dados).map((c) => c.id), ['3', '2', '4', '1']);
});

test('correções de cupão: resumo por estado e pendentes sem número novo', () => {
  assert.deepEqual(resumoDeCorrecoesCupao(dados), { pendentes: 2, aprovadas: 1, recusadas: 1, semNumeroNovo: 1 });
});

test('correções de cupão: descrição da mudança de número', () => {
  assert.equal(descreverCorrecao({ numero_anterior: '12345', numero_novo: '12354' }), '12345 → 12354');
  assert.equal(descreverCorrecao({ numero_anterior: '12345', numero_novo: null }), '12345 (sem número novo)');
});
