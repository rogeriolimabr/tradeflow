// T33b — recursos carteiras_cliente e transacoes_carteira (Wallet/Transaction do Base44): só admin, saldo só do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: carteira nasce vazia e bloqueada; saldo e totais enviados são ignorados', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id, saldo_kz: 999999, estado: 'ativo', total_recarregado_kz: 5 });
    assert.equal(c.saldo_kz, 0); assert.equal(c.estado, 'bloqueado'); assert.equal(c.total_recarregado_kz, 0); assert.equal(c.cliente_nome, t.emp1.nome);
  } finally { t.fechar(); }
});

test('trava: uma carteira por cliente; o cliente não muda; não se arquiva', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'carteiras_cliente', String(c.id), { cliente_id: t.emp2.id })).detalhes?.erros.cliente_id);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'carteiras_cliente', String(c.id))).status, 422);
  } finally { t.fechar(); }
});

test('trava: só o admin vê e mexe nas carteiras', () => {
  const t = ambiente();
  try {
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'carteiras_cliente', { cliente_id: t.emp1.id })).status, 403);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'transacoes_carteira', { carteira_id: 'x', valor_kz: 1 })).status, 403);
  } finally { t.fechar(); }
});

test('trava: recarga nasce pendente com cliente da carteira, valor inteiro > 0 e descrição por omissão', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    const m = t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: c.id, valor_kz: 50000, estado: 'CONFIRMADO', tipo: 'DEBITO_DIARIO', saldo_depois_kz: 1 });
    assert.equal(m.estado, 'PENDENTE'); assert.equal(m.tipo, 'RECARGA'); assert.equal(m.cliente_id, t.emp1.id); assert.equal(m.saldo_depois_kz, null);
    assert.match(String(m.descricao), /Recarga de/);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: c.id, valor_kz: 0 })).detalhes?.erros.valor_kz);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: 'inexistente', valor_kz: 10 })).detalhes?.erros.carteira_id);
  } finally { t.fechar(); }
});

test('trava: um movimento não se altera nem se arquiva', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    const m = t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: c.id, valor_kz: 100 });
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, 'transacoes_carteira', String(m.id), { valor_kz: 999 })).status, 409);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'transacoes_carteira', String(m.id))).status, 422);
  } finally { t.fechar(); }
});
