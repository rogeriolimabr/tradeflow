// T54b — regras do reembolso (réplica de reembolsoOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saldoReembolso, validarSolicitacao, seloReembolso, podeAutorizar, validarConfirmacao, validarAnulacao, ErroReembolso } from '../src/modulos/quero/reembolso.ts';

// tipo-unknown: qualquer função de teste pode ser executada
const estado = (fn: () => unknown): number | undefined => { try { fn(); } catch (e) { return e instanceof ErroReembolso ? e.status : -1; } return undefined; };

test('saldo: devido = recebido − saldo da venda; anulados não contam; excluir o próprio', () => {
  const rs = [{ id: 'a', valor: 3000, status: 'CONFIRMADO' as const }, { id: 'b', valor: 2000, status: 'SOLICITADO' as const }, { id: 'c', valor: 9000, status: 'ANULADO' as const }];
  const s = saldoReembolso(10000, 2000, rs);
  assert.deepEqual([s.devido, s.outros, s.disponivel], [8000, 5000, 3000]);
  assert.equal(saldoReembolso(10000, 2000, rs, 'b').disponivel, 5000);
  assert.equal(saldoReembolso(1000, 5000, []).devido, 0);
});

test('solicitar: motivo ≥ 5, Kz inteiro ≥ 1, pedido fora de rascunho/rejeitado, nunca acima do disponível', () => {
  const s = saldoReembolso(5000, 0, []);
  assert.equal(estado(() => validarSolicitacao({ valor: 100, motivo: 'abc', estadoPedido: 'CONFIRMADO' }, s)), 400);
  assert.equal(estado(() => validarSolicitacao({ valor: 10.5, motivo: 'devolução', estadoPedido: 'CONFIRMADO' }, s)), 400);
  assert.equal(estado(() => validarSolicitacao({ valor: 100, motivo: 'devolução', estadoPedido: 'RASCUNHO' }, s)), 409);
  assert.equal(estado(() => validarSolicitacao({ valor: 5001, motivo: 'devolução', estadoPedido: 'CONFIRMADO' }, s)), 409);
  assert.deepEqual(validarSolicitacao({ valor: 5000, motivo: ' devolução ', estadoPedido: 'APROVADO' }, s), { valor: 5000, motivo: 'devolução' });
});

test('autorizar: só SOLICITADO, outro utilizador ativo (separação de funções)', () => {
  const r = { status: 'SOLICITADO' as const, solicitado_por: 'u1' };
  assert.equal(estado(() => podeAutorizar(r, { id: 'u1', ativo: true })), 409);
  assert.equal(estado(() => podeAutorizar(r, { id: 'u2', ativo: false })), 403);
  assert.equal(estado(() => podeAutorizar({ status: 'AUTORIZADO', solicitado_por: 'u1' }, { id: 'u2', ativo: true })), 409);
  assert.equal(estado(() => podeAutorizar({ status: 'SOLICITADO' }, { id: 'u2', ativo: true })), 409);
  assert.equal(estado(() => podeAutorizar(r, { id: 'u2', ativo: true })), undefined);
});

test('confirmar: exige data e comprovativo, estado AUTORIZADO, selo e destino iguais, saldo ainda a cobrir', () => {
  const base = { status: 'AUTORIZADO' as const, valor: 3000, cliente_id: 'c1', pedido_id: 'p1', referencia: 'iban 1' };
  const aut = { ...base, autorizacao_selo: seloReembolso(base) };
  const ok = { data_pagamento: '2026-12-08', comprovativo: 'doc.pdf' };
  const saldo = saldoReembolso(5000, 0, []);
  assert.equal(estado(() => validarConfirmacao(aut, { comprovativo: 'x' }, saldo)), 400);
  assert.equal(estado(() => validarConfirmacao(aut, { data_pagamento: '2026-12-08', comprovativo: ' ' }, saldo)), 400);
  assert.equal(estado(() => validarConfirmacao({ ...aut, status: 'SOLICITADO' }, ok, saldo)), 409);
  assert.equal(validarConfirmacao(aut, ok, saldo).resultado, 'confirmar');
  assert.equal(validarConfirmacao({ ...aut, valor: 3500 }, ok, saldo).resultado, 'invalidar');
  assert.equal(validarConfirmacao(aut, { ...ok, referencia: 'IBAN 1' }, saldo).resultado, 'confirmar');
  assert.equal(validarConfirmacao(aut, { ...ok, referencia: 'outro' }, saldo).resultado, 'invalidar');
  assert.equal(estado(() => validarConfirmacao(aut, ok, saldoReembolso(2000, 0, []))), 409);
});

test('anular: motivo ≥ 5; confirmado não se anula aqui', () => {
  assert.equal(estado(() => validarAnulacao({ status: 'SOLICITADO' }, 'abc')), 400);
  assert.equal(estado(() => validarAnulacao({ status: 'CONFIRMADO' }, 'engano')), 409);
  assert.equal(validarAnulacao({ status: 'AUTORIZADO' }, ' engano '), 'engano');
});
