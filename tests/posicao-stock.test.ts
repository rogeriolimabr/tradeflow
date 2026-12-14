// T56i — posição de stock com reservas (réplica de mapearEfeitoStock / ensaio do Base44: abertura 10 + reserva 3 + expedir 2 + devolver 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { posicaoStock, reservaPermitida, libertacaoPermitida, movimentosExpedicao, efeitoMovimento } from '../src/modulos/kubuka/posicao-stock.ts';

test('cenário do Base44: abertura 10, reserva 3, expedição 2, devolução 1 → físico 9, reservado 1, disponível 8', () => {
  const p = posicaoStock(10, [
    { tipo: 'RESERVA', quantidade: 3 },
    { tipo: 'SAIDA_VENDA', quantidade: 2 }, { tipo: 'RESERVA_LIBERACAO', quantidade: 2 },
    { tipo: 'DEVOLUCAO', quantidade: 1 },
  ]);
  assert.deepEqual(p, { fisico: 9, reservado: 1, disponivel: 8 });
});

test('sem abertura o saldo é desconhecido (null), nunca zero; SALDO_ABERTURA como movimento não conta', () => {
  assert.equal(posicaoStock(null, [{ tipo: 'ENTRADA', quantidade: 5 }]), null);
  assert.equal(posicaoStock(undefined, []), null);
  assert.deepEqual(posicaoStock(0, [{ tipo: 'SALDO_ABERTURA', quantidade: 50 }]), { fisico: 0, reservado: 0, disponivel: 0 });
  assert.deepEqual(efeitoMovimento('TIPO_NOVO', 4), { fisico: 0, reservado: 0 });
});

test('quantidade tem de ser positiva (o sinal vem do tipo)', () => {
  assert.throws(() => posicaoStock(5, [{ tipo: 'SAIDA', quantidade: -2 }]));
  assert.throws(() => posicaoStock(5, [{ tipo: 'ENTRADA', quantidade: 0 }]));
});

test('trava: reservar só até ao disponível; saldo desconhecido não reserva', () => {
  const p = posicaoStock(10, [{ tipo: 'RESERVA', quantidade: 4 }]);
  assert.deepEqual(reservaPermitida(p, 6), { ok: true });
  assert.equal(reservaPermitida(p, 7).ok, false);
  assert.equal(reservaPermitida(null, 1).ok, false);
  assert.equal(reservaPermitida(p, 0).ok, false);
});

test('trava: libertar só o que está reservado', () => {
  const p = posicaoStock(10, [{ tipo: 'RESERVA', quantidade: 3 }]);
  assert.deepEqual(libertacaoPermitida(p, 3), { ok: true });
  assert.equal(libertacaoPermitida(p, 4).ok, false);
  assert.equal(libertacaoPermitida(null, 1).ok, false);
});

test('expedição gera saída física + libertação da reserva, e recusa mais do que o reservado ou o físico', () => {
  const p = posicaoStock(10, [{ tipo: 'RESERVA', quantidade: 3 }]);
  const r = movimentosExpedicao(p, 2);
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.movimentos, [{ tipo: 'SAIDA_VENDA', quantidade: 2 }, { tipo: 'RESERVA_LIBERACAO', quantidade: 2 }]);
  assert.equal(movimentosExpedicao(p, 4).ok, false);
  assert.equal(movimentosExpedicao(null, 1).ok, false);
});

test('cancelamento comercial não repõe stock: a posição não muda sem movimento (ensaio 15 do Base44)', () => {
  const movs = [{ tipo: 'RESERVA', quantidade: 3 }, { tipo: 'SAIDA_VENDA', quantidade: 2 }, { tipo: 'RESERVA_LIBERACAO', quantidade: 2 }];
  assert.deepEqual(posicaoStock(10, movs), { fisico: 8, reservado: 1, disponivel: 7 });
});
