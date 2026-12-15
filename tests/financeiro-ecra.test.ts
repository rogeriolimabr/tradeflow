import { test } from 'node:test';
import assert from 'node:assert/strict';
import { despesasDoMes, mesLuanda, resumoFinanceiro } from '../src/modulos/quero/financeiro-ecra.ts';

test('financeiro: pagamentos e reembolsos por situação; estornados e anulados não contam', () => {
  const r = resumoFinanceiro(
    [{ id: '1', status: 'REGISTADO', valor: 1000 }, { id: '2', status: 'VALIDADO', valor: 5000 }, { id: '3', status: 'VALIDADO', valor: 2500 }, { id: '4', status: 'ESTORNADO', valor: 9000 }],
    [{ id: 'a', status: 'SOLICITADO', valor: 300 }, { id: 'b', status: 'AUTORIZADO', valor: 400 }, { id: 'c', status: 'CONFIRMADO', valor: 500 }, { id: 'd', status: 'ANULADO', valor: 999 }],
  );
  assert.deepEqual(r.pagamentosPorValidar, { n: 1, kz: 1000 });
  assert.deepEqual(r.recebidoValidado, { n: 2, kz: 7500 });
  assert.deepEqual(r.reembolsosPorAutorizar, { n: 1, kz: 300 });
  assert.deepEqual(r.reembolsosPorPagar, { n: 1, kz: 400 });
  assert.deepEqual(r.reembolsosPagos, { n: 1, kz: 500 });
});

test('financeiro: valores inválidos ou negativos valem 0 e Kz fica inteiro', () => {
  const r = resumoFinanceiro([{ id: '1', status: 'VALIDADO', valor: '1200.9' }, { id: '2', status: 'VALIDADO', valor: -5 }, { id: '3', status: 'VALIDADO', valor: null }], []);
  assert.deepEqual(r.recebidoValidado, { n: 3, kz: 1200 });
});

test('financeiro: despesas só do mês pedido (mês de Luanda)', () => {
  const d = [{ id: '1', data: '2026-12-02', valor: 100 }, { id: '2', data: '2026-11-30', valor: 50 }, { id: '3', data: null, valor: 70 }, { id: '4', data: '2026-12-15', valor: 25 }];
  assert.deepEqual(despesasDoMes(d, '2026-12'), { n: 2, kz: 125 });
  assert.equal(mesLuanda(new Date('2026-12-31T23:30:00Z')), '2027-01');
});
