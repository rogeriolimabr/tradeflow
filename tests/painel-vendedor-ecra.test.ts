import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acoesAtrasadas, contarPedidos, dataLuanda, proximasAcoes } from '../src/modulos/quero/painel-vendedor-ecra.ts';

const ops = [
  { id: 'a', etapa: 'PROPOSTA', proxima_data: '2026-12-20' },
  { id: 'b', etapa: 'NEGOCIACAO', proxima_data: '2026-12-10' },
  { id: 'c', etapa: 'GANHA', proxima_data: '2026-12-01' },
  { id: 'd', etapa: 'PROSPECCAO', proxima_data: null },
  { id: 'e', etapa: 'QUALIFICACAO', proxima_data: '2026-12-15' },
];

test('painel do vendedor: próximas ações só de etapas abertas, por data, sem data no fim', () => {
  assert.deepEqual(proximasAcoes(ops).map((o) => o.id), ['b', 'e', 'a', 'd']);
  assert.equal(proximasAcoes(ops, 2).length, 2);
});

test('painel do vendedor: atraso é data anterior a hoje; hoje e etapas fechadas não contam', () => {
  assert.equal(acoesAtrasadas(ops, '2026-12-15'), 1);
});

test('painel do vendedor: contagem de pedidos por situação e data de Luanda', () => {
  assert.deepEqual(contarPedidos([{ id: '1', status: 'RASCUNHO' }, { id: '2', status: 'RASCUNHO' }, { id: '3', status: 'ENVIADO' }]), { RASCUNHO: 2, ENVIADO: 1 });
  assert.equal(dataLuanda(new Date('2026-12-14T23:30:00Z')), '2026-12-15');
});
