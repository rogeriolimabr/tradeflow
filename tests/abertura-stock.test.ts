// Abertura de stock (T56d): uma verificação por trava de oliveAbertura.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validarFormaLote, validarContaDoLote, avaliarSobreposicao, planearAbertura, estadoDoLote, loteOficial } from '../src/modulos/kubuka/abertura-stock.ts';

const lote = (extra = {}) => ({
  lote_id: 'ABERT-2026-01', is_teste: false, conta_contratante_id: 'c1', data_referencia: '2026-12-01', armazem_ref: 'WFCR', total_un: 30,
  linhas: [{ sku: 'A', quantidade: 10 }, { sku: 'B', quantidade: 20 }], ...extra,
});
const estado = (r: { ok: boolean; estado?: number }): number => (r.ok ? 0 : (r.estado ?? -1));

test('forma do lote: id, ambiente, data, armazém, linhas, quantidades e total', () => {
  assert.equal(validarFormaLote(lote(), false, '2026-12-08').ok, true);
  assert.equal(estado(validarFormaLote(lote({ lote_id: 'X-1' }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote(), true, '2026-12-08')), 403);
  assert.equal(estado(validarFormaLote(lote({ conta_contratante_id: '' }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ data_referencia: '01/12/2026' }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ data_referencia: '2026-12-09' }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ armazem_ref: 'wf' }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ linhas: [], total_un: 0 }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ linhas: Array.from({ length: 51 }, (_, i) => ({ sku: `S${i}`, quantidade: 1 })), total_un: 51 }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ linhas: [{ sku: 'A', quantidade: 1 }, { sku: 'A', quantidade: 2 }], total_un: 3 }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ linhas: [{ sku: 'A', quantidade: -5 }, { sku: 'B', quantidade: 35 }] }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ linhas: [{ sku: 'A', quantidade: 1.5 }, { sku: 'B', quantidade: 28.5 }] }), false, '2026-12-08')), 400);
  assert.equal(estado(validarFormaLote(lote({ total_un: 31 }), false, '2026-12-08')), 409);
  assert.equal(estado(validarFormaLote(lote({ linhas: [{ sku: 'A', quantidade: 0 }], total_un: 0 }), false, '2026-12-08')), 400);
});

test('conta: inexistente 404, inativa 409, ambiente diferente 403', () => {
  assert.equal(estado(validarContaDoLote(null, { is_teste: false })), 404);
  assert.equal(estado(validarContaDoLote({ status: 'INATIVO' }, { is_teste: false })), 409);
  assert.equal(estado(validarContaDoLote({ status: 'ATIVO', is_teste: true }, { is_teste: false })), 403);
  assert.equal(validarContaDoLote({ status: 'ATIVO' }, { is_teste: false }).ok, true);
});

test('sobreposição: SKU aberto por outro lote bloqueia (mesmo a zero); o mesmo lote não', () => {
  const reg = { A: { lote_id: 'ABERT-OUTRO', quantidade: 0 }, B: { lote_id: 'ABERT-2026-01', quantidade: 20 } };
  const r = avaliarSobreposicao([{ sku: 'A' }, { sku: 'B' }], reg, 'ABERT-2026-01');
  assert.equal(r.sobreposta, true);
  assert.equal(r.conflitos.length, 1);
  assert.match(r.conflitos[0]!, /A \(abertura registada no lote ABERT-OUTRO: 0 un\)/);
});

const prods = [{ id: 'p1', sku: 'A', nome: 'Água' }, { id: 'p2', sku: 'B', nome: 'Sumo', saldo_abertura_un: 20 }];

test('plano: produto virgem aceita; igual ao lote fica sem alteração', () => {
  const r = planearAbertura(lote(), prods, {}, {});
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(r.valor.plano.map((p) => [p.sku, p.antes, p.depois]), [['A', 0, 10], ['B', 20, 20]]);
    assert.deepEqual([r.valor.resumo.a_aplicar, r.valor.resumo.sem_alteracao, r.valor.resumo.total_un], [1, 1, 30]);
  }
});

test('plano: SKU inexistente ou duplicado 409; saldo divergente 409; sobreposição 409', () => {
  assert.equal(estado(planearAbertura(lote(), [prods[0]!], {}, {})), 409);
  assert.equal(estado(planearAbertura(lote(), [...prods, { id: 'p3', sku: 'A' }], {}, {})), 409);
  assert.equal(estado(planearAbertura(lote(), [prods[0]!, { ...prods[1]!, saldo_abertura_un: 7 }], {}, {})), 409);
  assert.equal(estado(planearAbertura(lote(), prods, { A: { lote_id: 'ABERT-OUTRO', quantidade: 0 } }, {})), 409);
});

test('plano: movimento anterior à data de referência recusa; posterior só conta no resumo', () => {
  assert.equal(estado(planearAbertura(lote(), prods, {}, { p1: [{ data_hora: '2026-11-30T10:00:00Z' }] })), 409);
  const r = planearAbertura(lote(), prods, {}, { p1: [{ data_hora: '2026-12-01T10:00:00Z' }, { data_hora: '2026-12-02T10:00:00Z' }] });
  assert.equal(r.ok && r.valor.resumo.movimentos_posteriores_a_referencia, 2);
});

test('estado do lote: só CONCLUIDA completo é aplicado; incompleto nunca', () => {
  assert.deepEqual(estadoDoLote({ status: 'CONCLUIDA', linhas_aplicadas: 19, linhas_total: 19 }), { estado: 'APLICADO', validado: true });
  assert.deepEqual(estadoDoLote({ status: 'CONCLUIDA', linhas_aplicadas: 7, linhas_total: 19 }), { estado: 'INCONSISTENTE', validado: false });
  assert.deepEqual(estadoDoLote({ status: 'FALHADA', linhas_aplicadas: 7, linhas_total: 19 }), { estado: 'PARCIAL', validado: false });
  assert.deepEqual(estadoDoLote({ status: 'FALHADA', linhas_aplicadas: 0, linhas_total: 19 }), { estado: 'FALHADO', validado: false });
  assert.equal(estadoDoLote({}).estado, 'NAO_APLICADO');
  assert.equal(estadoDoLote({ status: 'EM_CURSO' }).estado, 'EM_APLICACAO');
});

test('oficial só com aplicação completa e projeção confirmada', () => {
  assert.equal(loteOficial(true, true), true);
  assert.equal(loteOficial(true, false), false);
  assert.equal(loteOficial(false, true), false);
});
