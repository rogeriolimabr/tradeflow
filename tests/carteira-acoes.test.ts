// T33c — ações da carteira: aprovar recarga (uma só vez) e debitar o dia (uma vez por dia, saldo pode ficar negativo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
const nova = (t: Amb) => t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
const recarga = (t: Amb, cid: string, valor: number) => t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: cid, valor_kz: valor });
const carteira = (t: Amb, id: string) => t.registros.obter(t.admin, 'carteiras_cliente', String(id));

test('aprovar recarga: soma ao saldo, ativa, carimba e só se aprova uma vez', () => {
  const t = ambiente();
  try {
    const c = nova(t); const m = recarga(t, String(c.id), 500000);
    t.registros.executarAcao(t.admin, 'transacoes_carteira', String(m.id), 'aprovar');
    const dep = carteira(t, String(c.id));
    assert.equal(dep.saldo_kz, 500000); assert.equal(dep.total_recarregado_kz, 500000); assert.equal(dep.ultima_recarga_kz, 500000); assert.equal(dep.estado, 'ativo');
    const tx = t.registros.obter(t.admin, 'transacoes_carteira', String(m.id));
    assert.equal(tx.estado, 'CONFIRMADO'); assert.equal(tx.saldo_depois_kz, 500000); assert.equal(tx.confirmado_por, 'u-admin');
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, 'transacoes_carteira', String(m.id), 'aprovar')).status, 403); // a ação deixa de estar disponível depois de confirmada
    assert.equal(carteira(t, String(c.id)).saldo_kz, 500000);
  } finally { t.fechar(); }
});

test('só o admin aprova', () => {
  const t = ambiente();
  try {
    const m = recarga(t, String(nova(t).id), 100);
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'transacoes_carteira', String(m.id), 'aprovar')).status, 403);
  } finally { t.fechar(); }
});

test('débito do dia: mensalidade ÷ 30 dos contratos ATIVOS; repetir no mesmo dia não debita', () => {
  const t = ambiente();
  try {
    const c = nova(t);
    t.registros.executarAcao(t.admin, 'transacoes_carteira', String(recarga(t, String(c.id), 20000).id), 'aprovar');
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 330000, status: 'ATIVO' });
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, numero: 'CTR-S', valor_mensal: 999999, status: 'SUSPENSO' });
    const r1 = t.registros.executarAcao(t.admin, 'carteiras_cliente', String(c.id), 'debitar_dia') as { debitado: boolean; saldo_kz: number };
    assert.equal(r1.debitado, true); assert.equal(r1.saldo_kz, 20000 - 11000);
    const r2 = t.registros.executarAcao(t.admin, 'carteiras_cliente', String(c.id), 'debitar_dia') as { debitado: boolean };
    assert.equal(r2.debitado, false);
    const dep = carteira(t, String(c.id));
    assert.equal(dep.saldo_kz, 9000); assert.equal(dep.total_debitado_kz, 11000); assert.equal(dep.taxa_diaria_kz, 11000); assert.equal(dep.estado, 'aviso'); // 9000 < 20 % da mensalidade
    assert.equal(t.registros.listar(t.admin, 'transacoes_carteira', {}).itens.filter((x) => x.tipo === 'DEBITO_DIARIO').length, 1);
  } finally { t.fechar(); }
});

test('sem contrato ativo não debita; saldo fica negativo e bloqueia (sem arredondar a 0)', () => {
  const t = ambiente();
  try {
    const c = nova(t);
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, 'carteiras_cliente', String(c.id), 'debitar_dia')).status, 409);
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 330000, status: 'ATIVO' });
    t.registros.executarAcao(t.admin, 'transacoes_carteira', String(recarga(t, String(c.id), 4000).id), 'aprovar');
    t.registros.executarAcao(t.admin, 'carteiras_cliente', String(c.id), 'debitar_dia');
    const dep = carteira(t, String(c.id));
    assert.equal(dep.saldo_kz, -7000); assert.equal(dep.estado, 'bloqueado'); assert.equal(dep.dias_restantes, -1);
  } finally { t.fechar(); }
});
