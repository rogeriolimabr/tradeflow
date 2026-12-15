import { test } from 'node:test';
import assert from 'node:assert/strict';
import { produtosEmRuptura, resumirObservado, ultimosObservados, type ObservadoEcra } from '../src/modulos/kubuka/stock-observado-ecra.ts';

const o = (id: string, extra: Partial<ObservadoEcra> = {}): ObservadoEcra => ({ id, data: '2026-12-10', cliente_nome: 'Salão A', produto_nome: 'Fula 1L', sku: 'FULA1L', ruptura: false, ...extra });

test('stock observado: resumo conta rupturas e distintos sem diferenciar maiúsculas', () => {
  const r = resumirObservado([o('1', { ruptura: true }), o('2', { cliente_nome: 'salão a ' }), o('3', { cliente_nome: 'Salão B', sku: 'OUTRO' }), o('4', { arquivado: true, ruptura: true })]);
  assert.deepEqual(r, { registos: 3, rupturas: 1, clientes: 2, produtos: 2 });
});

test('stock observado: produtos em ruptura por frequência; últimos por data', () => {
  const l = produtosEmRuptura([o('1', { ruptura: true }), o('2', { ruptura: true, data: '2026-12-12', produto_nome: 'fula 1l' }), o('3', { ruptura: true, produto_nome: 'Óleo', sku: 'OL', data: '2026-12-14' }), o('4'), o('5', { ruptura: true, produto_nome: null, sku: null })]);
  assert.deepEqual(l, [{ produto: 'Fula 1L', vezes: 2, ultima: '2026-12-12' }, { produto: 'Óleo', vezes: 1, ultima: '2026-12-14' }]);
  assert.deepEqual(ultimosObservados([o('a', { data: '2026-12-01' }), o('b', { data: '2026-12-09' }), o('c', { arquivado: true })], 5).map((x) => x.id), ['b', 'a']);
});
