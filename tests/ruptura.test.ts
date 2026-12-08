// Ruptura de stock (T56): uma verificação por regra do Base44.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verificarRuptura, saidaPermitida } from '../src/modulos/kubuka/ruptura.ts';

const p = (id: string, disponivel: number | null, estoque_minimo: number | null, extra = {}) => ({ id, nome: `P${id}`, sku: `S${id}`, estoque_minimo, disponivel, ...extra });

test('alerta quando disponível ≤ mínimo (igual conta); acima não', () => {
  const r = verificarRuptura([p('1', 5, 5), p('2', 4, 5), p('3', 6, 5)], []);
  assert.deepEqual(r.map((a) => a.entidade_id), ['1', '2']);
  assert.equal(r[0]?.gravidade, 'ALTA');
  assert.equal(r[0]?.status, 'NOVO');
  assert.equal(r[0]?.titulo, 'Ruptura: P1');
});

test('sem mínimo (0 ou vazio) ou saldo desconhecido nunca alerta', () => {
  assert.deepEqual(verificarRuptura([p('1', 0, 0), p('2', 0, null), p('3', null, 10)], []), []);
});

test('não duplica alerta aberto (NOVO/LIDO) do mesmo produto e ambiente; tratado deixa criar outro; outro ambiente conta à parte', () => {
  const alertas = [
    { tipo: 'RUPTURA_STOCK', status: 'NOVO', entidade_id: '1' },
    { tipo: 'RUPTURA_STOCK', status: 'LIDO', entidade_id: '2' },
    { tipo: 'RUPTURA_STOCK', status: 'RESOLVIDO', entidade_id: '3' },
    { tipo: 'OUTRO', status: 'NOVO', entidade_id: '4' },
  ];
  const r = verificarRuptura([p('1', 1, 5), p('2', 1, 5), p('3', 1, 5), p('4', 1, 5), p('1', 1, 5, { ambiente: 'teste' })], alertas);
  assert.deepEqual(r.map((a) => `${a.entidade_id}|${a.ambiente}`), ['3|real', '4|real', '1|teste']);
});

test('o mesmo produto duas vezes na mesma passagem gera um só alerta', () => {
  assert.equal(verificarRuptura([p('1', 1, 5), p('1', 1, 5)], []).length, 1);
});

test('saída: só até ao disponível; saldo desconhecido e quantidade ≤ 0 recusam', () => {
  assert.deepEqual(saidaPermitida(10, 10), { ok: true });
  assert.equal(saidaPermitida(9, 10).ok, false);
  assert.equal(saidaPermitida(null, 1).ok, false);
  assert.equal(saidaPermitida(10, 0).ok, false);
});
