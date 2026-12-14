// T33a — regras da carteira do cliente (réplica de recarregarWallet, aprovarRecarga, debitoDiarioWallets): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { recarregar, aprovarRecarga, carteiraInicial, debitarDia, descricaoDebito, estadoPorSaldo, queimaDiaria, diasRestantes, diaLuanda, panicoPermitido, ErroCarteira, type Carteira } from '../src/modulos/organizacao/carteira-cliente.ts';

// tipo-unknown: qualquer função de teste pode ser executada
const estado = (fn: () => unknown): number | undefined => { try { fn(); } catch (e) { return e instanceof ErroCarteira ? e.status : -1; } return undefined; };
const AGORA = '2026-12-14T10:00:00Z';
const cart = (o: Partial<Carteira> = {}): Carteira => ({ saldo: 30000, queima_diaria: 1000, valor_mensal: 30000, dias_restantes: 30, estado: 'ativo', ultima_recarga_em: null, ultima_recarga_valor: 0, total_recarregado: 0, total_debitado: 0, ...o });

test('queima diária = mensal/30 arredondado; dias = saldo/queima sem limitar a zero', () => {
  assert.equal(queimaDiaria(30000), 1000);
  assert.equal(queimaDiaria(10000), 333);
  assert.equal(diasRestantes(2500, 1000), 2);
  assert.equal(diasRestantes(-1500, 1000), -2);
  assert.equal(diasRestantes(500, 0), 0);
});

test('estado: saldo ≤ 0 bloqueia, < 20 % do mensal avisa, senão ativo', () => {
  assert.equal(estadoPorSaldo(0, 30000), 'bloqueado');
  assert.equal(estadoPorSaldo(-5, 30000), 'bloqueado');
  assert.equal(estadoPorSaldo(5999, 30000), 'aviso');
  assert.equal(estadoPorSaldo(6000, 30000), 'ativo');
});

test('recarregar: só quem gere; valor > 0', () => {
  assert.equal(estado(() => recarregar(cart(), { valor: 100 }, false, AGORA)), 403);
  for (const v of [0, -5, 'x', undefined]) assert.equal(estado(() => recarregar(cart(), { valor: v }, true, AGORA)), 400);
});

test('recarga confirmada credita, reativa, regista última recarga e recalcula os dias', () => {
  const { carteira, transacao } = recarregar(cart({ saldo: -500, estado: 'bloqueado', queima_diaria: 1000 }), { valor: 10500.4 }, true, AGORA);
  assert.deepEqual([carteira.saldo, carteira.estado, carteira.ultima_recarga_valor, carteira.total_recarregado, carteira.dias_restantes], [10000, 'ativo', 10500, 10500, 10]);
  assert.deepEqual([transacao.estado, transacao.saldo_depois, transacao.tipo], ['confirmado', 10000, 'recarga']);
});

test('recarga pendente não mexe na carteira; só guarda a transação com o comprovativo', () => {
  const c = cart();
  const r = recarregar(c, { valor: 5000, pendente: true, comprovativo_url: 'u' }, true, AGORA);
  assert.deepEqual(r.carteira, c);
  assert.deepEqual([r.transacao.estado, r.transacao.comprovativo_url, r.transacao.saldo_depois], ['pendente', 'u', 30000]);
});

test('aprovar: só quem gere, só recarga, só pendente (já processada = 409); credita e reativa', () => {
  const pend = recarregar(cart({ estado: 'bloqueado', saldo: 0 }), { valor: 4000, pendente: true }, true, AGORA).transacao;
  assert.equal(estado(() => aprovarRecarga(cart(), pend, false, AGORA)), 403);
  assert.equal(estado(() => aprovarRecarga(cart(), { ...pend, tipo: 'debito_diario' }, true, AGORA)), 400);
  assert.equal(estado(() => aprovarRecarga(cart(), { ...pend, estado: 'confirmado' }, true, AGORA)), 409);
  const r = aprovarRecarga(cart({ estado: 'bloqueado', saldo: 0 }), pend, true, AGORA);
  assert.deepEqual([r.carteira.saldo, r.carteira.estado, r.carteira.total_recarregado, r.transacao.estado], [4000, 'ativo', 4000, 'confirmado']);
});

test('carteira nova: saldo = valor mensal, 30 dias, sem débito no primeiro dia', () => {
  const { carteira, transacao } = carteiraInicial(30000, AGORA);
  assert.deepEqual([carteira.saldo, carteira.queima_diaria, carteira.dias_restantes, carteira.total_debitado, carteira.estado], [30000, 1000, 30, 0, 'ativo']);
  assert.equal(transacao.descricao, 'Recarga inicial (primeiro mês pré-pago)');
});

test('débito diário: desconta a queima, atualiza totais, estado e dias; idempotente por dia', () => {
  const r = debitarDia(cart({ saldo: 7000 }), 30000, '2026-12-14', []);
  assert.deepEqual([r?.carteira.saldo, r?.carteira.total_debitado, r?.carteira.estado, r?.carteira.dias_restantes, r?.transacao.descricao], [6000, 1000, 'ativo', 6, 'Débito diário (2026-12-14)']);
  assert.equal(debitarDia(cart(), 30000, '2026-12-14', [descricaoDebito('2026-12-14')]), null);
  assert.notEqual(debitarDia(cart(), 30000, '2026-12-15', [descricaoDebito('2026-12-14')]), null);
});

test('débito: o saldo pode ficar negativo (devedor), nunca se corta em 0; bloqueia', () => {
  const r = debitarDia(cart({ saldo: 400 }), 30000, '2026-12-14', []);
  assert.deepEqual([r?.carteira.saldo, r?.carteira.estado, r?.transacao.saldo_depois, r?.carteira.dias_restantes], [-600, 'bloqueado', -600, -1]);
});

test('débito: já bloqueada e sem saldo salta; bloqueada com saldo positivo continua a debitar', () => {
  assert.equal(debitarDia(cart({ estado: 'bloqueado', saldo: 0 }), 30000, '2026-12-14', []), null);
  assert.equal(debitarDia(cart({ estado: 'bloqueado', saldo: -10 }), 30000, '2026-12-14', []), null);
  assert.notEqual(debitarDia(cart({ estado: 'bloqueado', saldo: 50 }), 30000, '2026-12-14', []), null);
});

test('débito: aviso abaixo de 20 % do valor mensal', () => {
  assert.equal(debitarDia(cart({ saldo: 6500 }), 30000, '2026-12-14', [])?.carteira.estado, 'aviso');
});

test('dia em hora de Luanda: 23:30 UTC já é o dia seguinte', () => {
  assert.equal(diaLuanda('2026-12-14T23:30:00Z'), '2026-12-15');
  assert.equal(diaLuanda('2026-12-14T22:59:00Z'), '2026-12-14');
  assert.equal(estado(() => diaLuanda('xx')), 400);
});

test('pânico: só a carteira bloqueada impede; sem carteira passa', () => {
  assert.equal(panicoPermitido({ estado: 'bloqueado' }), false);
  assert.equal(panicoPermitido({ estado: 'aviso' }), true);
  assert.equal(panicoPermitido(null), true);
});
