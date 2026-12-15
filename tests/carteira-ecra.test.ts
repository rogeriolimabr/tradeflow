// T33g — regras puras do ecrã da carteira do cliente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { corpoPedidoRecarga, estadoCarteira, lerValorRecarga, recargasPendentes, sinalMovimento } from '../src/modulos/organizacao/carteira-ecra.ts';

test('estado: bloqueada e saldo baixo avisam; ativa não; desconhecido não rebenta', () => {
  assert.equal(estadoCarteira('ativo').aviso, null);
  assert.match(String(estadoCarteira('aviso').aviso), /recarga/);
  assert.equal(estadoCarteira('bloqueado').cor, 'vermelho');
  assert.deepEqual([estadoCarteira('x').rotulo, estadoCarteira('x').cor], ['x', 'cinza']);
});

test('valor digitado: só inteiro > 0 em Kz', () => {
  assert.equal(lerValorRecarga('25000'), 25000);
  assert.equal(lerValorRecarga(' 25 000 '), 25000);
  for (const mau of ['', '0', '-5', '1,5', '1.5', 'abc', '1e3', '9999999999999']) assert.equal(lerValorRecarga(mau), null);
});

test('movimentos: recarga confirmada soma, débito subtrai, pendente não conta', () => {
  assert.deepEqual(sinalMovimento({ tipo: 'RECARGA', estado: 'CONFIRMADO', valor_kz: 1 }), { sinal: '+', conta: true, rotulo: 'Recarga' });
  assert.equal(sinalMovimento({ tipo: 'DEBITO_DIARIO', estado: 'CONFIRMADO', valor_kz: 1 }).sinal, '-');
  assert.equal(sinalMovimento({ tipo: 'RECARGA', estado: 'PENDENTE', valor_kz: 1 }).conta, false);
  assert.equal(recargasPendentes([{ tipo: 'RECARGA', estado: 'PENDENTE', valor_kz: 1 }, { tipo: 'RECARGA', estado: 'CONFIRMADO', valor_kz: 1 }, { tipo: 'DEBITO_DIARIO', estado: 'CONFIRMADO', valor_kz: 1 }]), 1);
});

test('corpo do pedido: o comprovativo só segue se existir e couber (300)', () => {
  assert.deepEqual(corpoPedidoRecarga(5000, ''), { valor_kz: 5000 });
  assert.deepEqual(corpoPedidoRecarga(5000, '  '), { valor_kz: 5000 });
  assert.deepEqual(corpoPedidoRecarga(5000, ' /arquivos/a.jpg '), { valor_kz: 5000, comprovativo_url: '/arquivos/a.jpg' });
  assert.deepEqual(corpoPedidoRecarga(5000, 'x'.repeat(301)), { valor_kz: 5000 });
});
