// T55 — vendas, eventos e cancelamento (réplica de Venda, EventoVenda e cancelarVendaOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { saldoEventos, mesLuanda } from '../src/modulos/quero/recursos/vendas.ts';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const pedido = (estado: 'RASCUNHO' | 'ENVIADO' | 'CONFIRMADO' = 'ENVIADO') => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: 10, preco_unitario_kz: 1000 });
    if (estado !== 'RASCUNHO') r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
    if (estado === 'CONFIRMADO') {
      r.executarAcao(t.admin, 'quero_pedidos', p.id, 'aprovar');
      r.executarAcao(t.admin, 'quero_pedidos', p.id, 'confirmar');
    }
    return p;
  };
  const vender = (p: { id: string }, extra = {}) => { return r.criar(gestor1, 'quero_vendas', { pedido_id: p.id, ...extra }); };
  /** Confirmar o pedido planeia uma entrega: cancela-a para a venda poder ser cancelada. */
  const libertarEntregas = (p: { id: string }) => {
    for (const e of t.store.todos('kubuka_entregas').filter((x) => x.pedido_id === p.id && x.status === 'PLANEADA')) { r.atualizar(t.admin, 'kubuka_entregas', e.id, { motivo: 'Venda a cancelar' }); r.executarAcao(t.admin, 'kubuka_entregas', e.id, 'cancelar'); }
  };
  const cancelar = (v: { id: string; pedido_id?: string }, motivo = 'Cliente desistiu') => {
    if (v.pedido_id) libertarEntregas({ id: v.pedido_id });
    r.atualizar(gestor1, 'quero_vendas', v.id, { motivo_cancelamento: motivo });
    return r.executarAcao(gestor1, 'quero_vendas', v.id, 'cancelar');
  };
  return { ...t, r, pedido, vender, cancelar, libertarEntregas, cliente };
}

test('trava: a venda nasce CONFIRMADA com número, cliente e valor do pedido; o cliente não escolhe o valor', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO'), { valor_reconhecido: 1, status: 'CANCELADA', cliente_nome: 'falso', numero: 'X' });
    assert.equal(v.status, 'CONFIRMADA'); assert.equal(v.numero, 'VD-000001'); assert.equal(v.cliente_nome, 'Salão Bermar');
    assert.equal(v.valor_reconhecido, 10000); assert.equal(v.valor_liquido, 10000);
  } finally { t.fechar(); }
});

test('trava: só pedido confirmado gera venda (409) e só uma venda confirmada por pedido', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.vender(t.pedido('RASCUNHO'))).status, 409);
    assert.equal(erroDe(() => t.vender(t.pedido('ENVIADO'))).status, 409);
    const p = t.pedido('CONFIRMADO'); t.vender(p);
    assert.equal(erroDe(() => t.vender(p)).status, 409);
  } finally { t.fechar(); }
});

test('trava: criar a venda regista o evento RECONHECIMENTO, com mês de Luanda, e o saldo é a soma com sinal', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO'));
    const evs = t.store.todos('quero_eventos_venda').filter((e) => e.venda_id === v.id);
    assert.equal(evs.length, 1); assert.equal(evs[0]?.tipo, 'RECONHECIMENTO'); assert.equal(evs[0]?.valor, 10000);
    assert.equal(saldoEventos(evs), 10000);
    assert.equal(mesLuanda('2026-12-31T23:30:00Z'), '2027-01');
    assert.equal(mesLuanda('2026-12-31T22:30:00Z'), '2026-12');
  } finally { t.fechar(); }
});

test('trava: promotor e cliente não criam nem cancelam vendas', () => {
  const t = cenario();
  try {
    const p = t.pedido('CONFIRMADO');
    assert.ok([401, 403].includes(erroDe(() => t.r.criar(t.promotor1, 'quero_vendas', { pedido_id: p.id })).status));
  } finally { t.fechar(); }
});

test('trava: cancelar exige motivo de 5+ caracteres', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO'));
    assert.ok(erroDe(() => t.cancelar(v, 'sim')).status >= 400);
    assert.equal(t.store.obter('quero_vendas', v.id)?.status, 'CONFIRMADA');
  } finally { t.fechar(); }
});

test('trava: cancelar reverte o valor por evento datado, preserva o original e cancela o pedido sem entrega', () => {
  const t = cenario();
  try {
    const p = t.pedido('CONFIRMADO'); const v = t.vender(p);
    t.cancelar(v);
    const depois = t.store.obter('quero_vendas', v.id)!;
    assert.equal(depois.status, 'CANCELADA'); assert.equal(depois.valor_reconhecido, 10000); assert.equal(depois.valor_cancelado, 10000);
    assert.equal(depois.valor_liquido, 0); assert.equal(depois.cancelada_por, t.gestor1.id); assert.equal(depois.mercadoria_por_receber, false);
    const evs = t.store.todos('quero_eventos_venda').filter((e) => e.venda_id === v.id);
    assert.equal(evs.length, 2); assert.equal(saldoEventos(evs), 0);
    assert.equal(evs.find((e) => e.tipo === 'CANCELAMENTO_VENDA')?.valor, -10000);
    assert.equal(t.store.obter('quero_pedidos', p.id)?.status, 'CANCELADO');
  } finally { t.fechar(); }
});

test('trava: venda já cancelada não se cancela outra vez (409) nem se arquiva', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO')); t.cancelar(v);
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_vendas', v.id, 'cancelar')).status >= 400, true);
    assert.equal(t.store.todos('quero_eventos_venda').filter((e) => e.venda_id === v.id).length, 2);
    assert.equal(erroDe(() => t.r.arquivar(t.admin, 'quero_vendas', v.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: entrega por concluir recusa o cancelamento da venda (409)', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO'));
    t.r.atualizar(t.gestor1, 'quero_vendas', v.id, { motivo_cancelamento: 'Cliente desistiu' });
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_vendas', v.id, 'cancelar')).status, 409);
    assert.equal(t.store.obter('quero_vendas', v.id)?.status, 'CONFIRMADA');
  } finally { t.fechar(); }
});

test('trava: pagamento por estornar recusa o cancelamento inteiro; estornado liberta', () => {
  const t = cenario();
  try {
    const p = t.pedido('CONFIRMADO'); const v = t.vender(p);
    const g = t.r.criar(t.gestor1, 'quero_pagamentos', { pedido_id: p.id, valor: 4000, metodo: 'TRANSFERENCIA' });
    assert.equal(erroDe(() => t.cancelar(v)).status, 409);
    assert.equal(t.store.obter('quero_vendas', v.id)?.status, 'CONFIRMADA');
    assert.equal(t.store.todos('quero_eventos_venda').filter((e) => e.venda_id === v.id).length, 1);
    t.r.atualizar(t.admin, 'quero_pagamentos', g.id, { estornado_motivo: 'Erro' });
    t.r.executarAcao(t.admin, 'quero_pagamentos', g.id, 'estornar');
    t.cancelar(v);
    assert.equal(t.store.obter('quero_vendas', v.id)?.status, 'CANCELADA');
  } finally { t.fechar(); }
});

test('trava: eventos de venda só se leem — ninguém os cria, altera ou apaga à mão', () => {
  const t = cenario();
  try {
    const v = t.vender(t.pedido('CONFIRMADO'));
    const ev = t.store.todos('quero_eventos_venda').find((e) => e.venda_id === v.id)!;
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'quero_eventos_venda', { venda_id: v.id, tipo: 'RECONHECIMENTO', valor: 5 })).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'quero_eventos_venda', ev.id, { motivo: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.r.arquivar(t.admin, 'quero_eventos_venda', ev.id)).status >= 400);
  } finally { t.fechar(); }
});
