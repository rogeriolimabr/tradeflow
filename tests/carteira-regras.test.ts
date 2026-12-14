// T33a — regras puras da carteira (Wallet do Base44).
import test from 'node:test';
import assert from 'node:assert/strict';
import { taxaDiaria, estadoDaCarteira, diasRestantes, mensalPorCliente, carteiraInicial, debitarDia, recarregar } from '../src/modulos/organizacao/carteira.ts';

test('taxa diária = mensalidade ÷ 30 arredondada (casos reais do Base44)', () => {
  assert.equal(taxaDiaria(330000), 11000); assert.equal(taxaDiaria(280000), 9333); assert.equal(taxaDiaria(3160000), 105333);
});

test('estado: ≤ 0 bloqueado, < 20 % da mensalidade aviso, senão ativo', () => {
  assert.equal(estadoDaCarteira(0, 100), 'bloqueado'); assert.equal(estadoDaCarteira(-5, 100), 'bloqueado');
  assert.equal(estadoDaCarteira(19, 100), 'aviso'); assert.equal(estadoDaCarteira(20, 100), 'ativo');
});

test('dias restantes: devedor dá negativo; sem taxa dá 0', () => {
  assert.equal(diasRestantes(-6987, 11000), -1); assert.equal(diasRestantes(270667, 9333), 29); assert.equal(diasRestantes(500, 0), 0);
});

test('só contratos ATIVOS somam, por cliente', () => {
  const m = mensalPorCliente([{ cliente_id: 'a', status: 'ATIVO', valor_mensal: 100 }, { cliente_id: 'a', status: 'ativo', valor_mensal: 50 }, { cliente_id: 'a', status: 'SUSPENSO', valor_mensal: 999 }, { status: 'ATIVO', valor_mensal: 7 }, { cliente_id: 'b', status: 'ATIVO', valor_mensal: null }]);
  assert.equal(m.get('a'), 150); assert.equal(m.get('b'), 0); assert.equal(m.size, 2);
});

test('carteira inicial: saldo = 1 mensalidade, 30 dias, nada debitado', () => {
  const c = carteiraInicial(300000);
  assert.deepEqual([c.saldo, c.total_debitado, c.dias_restantes, c.estado, c.taxa_diaria], [300000, 0, 30, 'ativo', 10000]);
});

test('débito do dia desce o saldo e pode ficar negativo (nunca a 0)', () => {
  const r = debitarDia({ ...carteiraInicial(330000), saldo: 4000, total_debitado: 100 }, 330000, false);
  assert.ok(r); assert.equal(r.valor, 11000); assert.equal(r.carteira.saldo, -7000); assert.equal(r.carteira.estado, 'bloqueado'); assert.equal(r.carteira.total_debitado, 11100);
});

test('débito é idempotente no dia e não repete em carteira bloqueada sem saldo', () => {
  const c = carteiraInicial(330000);
  assert.equal(debitarDia(c, 330000, true), null);
  const devedora = debitarDia({ ...c, saldo: 1000 }, 330000, false)?.carteira;
  assert.ok(devedora); assert.equal(debitarDia(devedora, 330000, false), null);
});

test('recarga: valor inteiro > 0; estado segue o saldo', () => {
  const c = { ...carteiraInicial(330000), saldo: -6987, estado: 'bloqueado' as const };
  assert.throws(() => recarregar(c, 0), RangeError); assert.throws(() => recarregar(c, 1.5), RangeError);
  const curta = recarregar(c, 5000); assert.equal(curta.saldo, -1987); assert.equal(curta.estado, 'bloqueado');
  const boa = recarregar(c, 500000); assert.equal(boa.saldo, 493013); assert.equal(boa.estado, 'ativo'); assert.equal(boa.total_recarregado, 330000 + 500000);
});
