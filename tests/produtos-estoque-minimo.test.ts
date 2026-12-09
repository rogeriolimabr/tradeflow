// T56c — estoque_minimo no produto (réplica de Produto.estoque_minimo do Base44), alimenta verificarRuptura.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { verificarRuptura } from '../src/modulos/kubuka/ruptura.ts';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: stock mínimo é inteiro ≥ 0 (omissão 0 = sem alerta) e alimenta a verificação de ruptura', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', preco_kz: 1500 });
    assert.equal(p.estoque_minimo, 0);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'produtos', p.id, { estoque_minimo: -1 })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'produtos', p.id, { estoque_minimo: 2.5 })).status >= 400);
    assert.equal(verificarRuptura([{ id: p.id, nome: 'Óleo', disponivel: 0, estoque_minimo: Number(p.estoque_minimo) }], []).length, 0);
    const q = t.registros.atualizar(t.gestor1, 'produtos', p.id, { estoque_minimo: 10 });
    assert.equal(q.estoque_minimo, 10);
    assert.equal(verificarRuptura([{ id: p.id, nome: 'Óleo', disponivel: 10, estoque_minimo: Number(q.estoque_minimo) }], []).length, 1);
  } finally { t.fechar(); }
});

test('saldo de abertura (T56e): nasce vazio e não se edita à mão (só a abertura de stock o define)', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 5L', sku: 'FULA5L', preco_kz: 6000, saldo_abertura_un: 999 });
    assert.equal(p.saldo_abertura_un ?? null, null);
    const q = t.registros.atualizar(t.gestor1, 'produtos', p.id, { saldo_abertura_un: 50 });
    assert.equal(q.saldo_abertura_un ?? null, null);
  } finally { t.fechar(); }
});
