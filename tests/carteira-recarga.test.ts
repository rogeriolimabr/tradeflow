// T33g — pedido de recarga pelo cliente: nasce PENDENTE na própria carteira, não mexe no saldo, só o admin aprova.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { pedirRecarga, MAX_PENDENTES } from '../src/modulos/organizacao/carteira-recarga.ts';
import { ErroCarteira } from '../src/modulos/organizacao/carteira-servidor.ts';
import { EntradaPedirRecarga } from '../src/modulos/organizacao/entradas-http.ts';

function cenario() {
  const t = ambiente();
  const c1 = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
  const c2 = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp2.id });
  const permitido = { store: t.store, registros: { exigir: () => undefined, criar: t.registros.criar } }; // `ler` concedido por função configurada
  const g2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
  return { ...t, c1, c2, permitido, g2 };
}

test('o cliente pede recarga na própria carteira: PENDENTE, saldo intacto, cliente_id da entrada ignorado', () => {
  const t = cenario();
  try {
    const r = pedirRecarga(t.permitido, t.g2, { valor_kz: 25000, cliente_id: t.emp1.id });
    assert.equal(r.carteira_id, t.c2.id);
    assert.equal(r.estado, 'PENDENTE');
    const m = t.registros.obter(t.admin, 'transacoes_carteira', r.movimento_id);
    assert.deepEqual([m.tipo, m.estado, m.valor_kz, m.cliente_id], ['RECARGA', 'PENDENTE', 25000, t.emp2.id]);
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c2.id)).saldo_kz, 0);
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c1.id)).saldo_kz, 0);
  } finally { t.fechar(); }
});

test('só a aprovação do administrador muda o saldo, uma única vez', () => {
  const t = cenario();
  try {
    const r = pedirRecarga(t.permitido, t.g2, { valor_kz: 8000 });
    t.registros.executarAcao(t.admin, 'transacoes_carteira', r.movimento_id, 'aprovar');
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c2.id)).saldo_kz, 8000);
    assert.throws(() => t.registros.executarAcao(t.admin, 'transacoes_carteira', r.movimento_id, 'aprovar'));
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c2.id)).saldo_kz, 8000);
  } finally { t.fechar(); }
});

test('sem permissão de ler → recusa; valor inválido → 422; sem carteira → 404; sem empresa → 422', () => {
  const t = cenario();
  try {
    assert.throws(() => pedirRecarga(t, t.promotor1, { valor_kz: 1000 }));
    for (const v of [0, -5, 10.5, Number.NaN]) assert.throws(() => pedirRecarga(t.permitido, t.g2, { valor_kz: v }), (e: Error) => e instanceof ErroCarteira && e.status === 422);
    const outra = { ...t.g2, empresa_id: 'sem-carteira' };
    assert.throws(() => pedirRecarga(t.permitido, outra, { valor_kz: 1000 }), (e: Error) => e instanceof ErroCarteira && e.status === 404);
    assert.throws(() => pedirRecarga(t.permitido, { ...t.g2, empresa_id: null }, { valor_kz: 1000 }), (e: Error) => e instanceof ErroCarteira && e.status === 422);
  } finally { t.fechar(); }
});

test('trava de pedidos por aprovar: no limite → 409; depois de aprovar um, volta a poder pedir', () => {
  const t = cenario();
  try {
    const ids: string[] = [];
    for (let i = 0; i < MAX_PENDENTES; i++) ids.push(pedirRecarga(t.permitido, t.g2, { valor_kz: 1000 + i }).movimento_id);
    assert.throws(() => pedirRecarga(t.permitido, t.g2, { valor_kz: 999 }), (e: Error) => e instanceof ErroCarteira && e.status === 409);
    t.registros.executarAcao(t.admin, 'transacoes_carteira', ids[0] as string, 'aprovar');
    assert.equal(pedirRecarga(t.permitido, t.g2, { valor_kz: 999 }).estado, 'PENDENTE');
  } finally { t.fechar(); }
});

test('o administrador indica o cliente; a entrada HTTP só aceita valor inteiro, comprovativo e cliente', () => {
  const t = cenario();
  try {
    assert.equal(pedirRecarga(t.permitido, t.admin, { valor_kz: 500, cliente_id: t.emp1.id }).carteira_id, t.c1.id);
    assert.equal(EntradaPedirRecarga.safeParse({ valor_kz: 100 }).success, true);
    for (const mau of [{ valor_kz: 1.5 }, { valor_kz: 0 }, { valor_kz: '100' }, { valor_kz: 100, estado: 'CONFIRMADO' }, {}]) assert.equal(EntradaPedirRecarga.safeParse(mau).success, false);
  } finally { t.fechar(); }
});
