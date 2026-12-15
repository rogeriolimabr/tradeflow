// T43p — regras puras do ecrã de erros e pendências dos cupões.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diferencaDaPendencia, ordenarErrosCupao, ordenarPendenciasCupao, resumoDeErrosCupao } from '../src/modulos/campo/erros-cupoes-ecra.ts';

const erros = [
  { id: '1', status: 'CORRIGIDO', severidade: 'critica', data_analise: '2026-12-14' },
  { id: '2', status: 'PENDENTE', severidade: 'baixa', data_analise: '2026-12-13' },
  { id: '3', status: 'EM_ANALISE', severidade: 'critica', data_analise: '2026-12-10' },
  { id: '4', status: 'PENDENTE', severidade: 'critica', data_analise: '2026-12-12' },
];
const pend = [
  { id: 'a', resolvido: true, data: '2026-12-14' },
  { id: 'b', resolvido: false, data: '2026-12-10' },
  { id: 'c', resolvido: false, data: '2026-12-12' },
];

test('erros de cupão: por tratar primeiro, mais graves antes, depois os tratados', () => {
  assert.deepEqual(ordenarErrosCupao(erros).map((e) => e.id), ['4', '3', '2', '1']);
});

test('pendências de cupão: por resolver primeiro, dia mais recente antes', () => {
  assert.deepEqual(ordenarPendenciasCupao(pend).map((p) => p.id), ['c', 'b', 'a']);
});

test('erros de cupão: resumo conta por tratar, críticos, tratados e pendências por resolver', () => {
  assert.deepEqual(resumoDeErrosCupao(erros, pend), { porTratar: 3, criticosPorTratar: 2, tratados: 1, pendenciasPorResolver: 2 });
});

test('pendência: diferença só existe com os dois valores', () => {
  assert.equal(diferencaDaPendencia({ id: 'x', declarado: 10, saldo_sistema: 7 }), 3);
  assert.equal(diferencaDaPendencia({ id: 'x', declarado: null, saldo_sistema: 7 }), null);
  assert.equal(diferencaDaPendencia({ id: 'x' }), null);
});
