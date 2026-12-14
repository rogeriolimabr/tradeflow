// T55e — cancelamento em lote de vendas (réplica de cancelarVendasLoteOlive): prever, lote, seleção, bloqueios e travas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { classificarCandidato, lerModo, temReservaAtiva, validarExecucaoLote } from '../src/modulos/quero/cancelamento-lote.ts';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Lote = {
  modo: string; total?: number; alvos?: number; elegiveis?: { pedido_id: string }[]; bloqueados?: { pedido_id: string; bloqueio: string }[];
  // tipo-unknown: itens de pendentes e falhados não são lidos nos testes
  processados?: number; restantes?: number; concluidos?: { pedido_id: string; mercadoria_por_receber: boolean }[]; pendentes?: unknown[]; falhados?: unknown[];
};

function cenario(vendas = 3) {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 100 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): { pedido: { id: string } }; cancelarVendasLote(u: unknown, d: unknown): Lote } }).quero;
  const pedidos = Array.from({ length: vendas }, (_, n) => quero.vendaDireta(t.gestor1, { request_id: `req-vd-000${n + 1}`, cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 2 }] }).pedido.id);
  const lote = (extra = {}, usuario: object = t.gestor1) => quero.cancelarVendasLote(usuario, { modo: 'lote', motivo: 'Limpeza de vendas', request_id: 'lote-0001', ...extra });
  return { ...t, pedidos, lote, quero };
}

test('trava: prever lista elegíveis sem alterar nada; sem modo vale prever; modo inválido 400', () => {
  const t = cenario();
  try {
    const p = t.quero.cancelarVendasLote(t.gestor1, {});
    assert.equal(p.modo, 'prever'); assert.equal(p.alvos, 3); assert.equal(p.elegiveis?.length, 3); assert.equal(p.bloqueados?.length, 0);
    assert.ok(t.store.todos('quero_vendas').every((v) => v.status === 'CONFIRMADA'));
    assert.equal(erroDe(() => t.quero.cancelarVendasLote(t.gestor1, { modo: 'tudo' })).status, 400);
  } finally { t.fechar(); }
});

test('trava: só admin e gestor; promotor recusado', () => {
  const t = cenario(1);
  try {
    assert.ok(erroDe(() => t.lote({}, t.promotor1)).status >= 400);
    assert.ok(t.store.todos('quero_vendas').every((v) => v.status === 'CONFIRMADA'));
  } finally { t.fechar(); }
});

test('trava: motivo curto 400 e seleção sem pedido_ids 400', () => {
  const t = cenario(1);
  try {
    assert.equal(erroDe(() => t.lote({ motivo: 'x' })).status, 400);
    assert.equal(erroDe(() => t.lote({ modo: 'selecao' })).status, 400);
    assert.ok(t.store.todos('quero_vendas').every((v) => v.status === 'CONFIRMADA'));
  } finally { t.fechar(); }
});

test('trava: o lote anula por limite e deixa restantes; repetir termina; stock não é reposto (mercadoria por receber)', () => {
  const t = cenario(3);
  try {
    const a = t.lote({ limite: 2 });
    assert.equal(a.processados, 2); assert.equal(a.concluidos?.length, 2); assert.equal(a.restantes, 1);
    assert.ok(a.concluidos?.every((c) => c.mercadoria_por_receber === true));
    const b = t.lote({ limite: 2 });
    assert.equal(b.concluidos?.length, 1); assert.equal(b.restantes, 0);
    assert.ok(t.store.todos('quero_vendas').every((v) => v.status === 'ANULADA'));
    const c = t.quero.cancelarVendasLote(t.gestor1, { modo: 'prever' });
    assert.equal(c.total, 0);
  } finally { t.fechar(); }
});

test('trava: seleção só toca nos pedidos indicados', () => {
  const t = cenario(3);
  try {
    const r = t.lote({ modo: 'selecao', pedido_ids: [t.pedidos[1]] });
    assert.deepEqual(r.concluidos?.map((c) => c.pedido_id), [t.pedidos[1]]);
    assert.equal(t.store.todos('quero_vendas').filter((v) => v.status === 'ANULADA').length, 1);
  } finally { t.fechar(); }
});

test('trava: pagamento por estornar bloqueia o pedido e a venda fica intacta', () => {
  const t = cenario(2);
  try {
    t.registros.criar(t.gestor1, 'quero_pagamentos', { pedido_id: t.pedidos[0], valor: 1000, metodo: 'TRANSFERENCIA' });
    const p = t.quero.cancelarVendasLote(t.gestor1, { modo: 'prever' });
    assert.equal(p.alvos, 1); assert.equal(p.bloqueados?.length, 1);
    assert.match(p.bloqueados?.[0]?.bloqueio ?? '', /Pagamentos por estornar: 1/);
    const r = t.lote();
    assert.equal(r.concluidos?.length, 1);
    assert.equal(t.store.todos('quero_vendas').filter((v) => v.status === 'CONFIRMADA').length, 1);
  } finally { t.fechar(); }
});

test('trava: reenvio com o mesmo request_id não repete e não duplica eventos', () => {
  const t = cenario(1);
  try {
    t.lote();
    const eventos = t.store.todos('quero_eventos_venda').length;
    const b = t.lote();
    assert.equal(b.concluidos?.length ?? 0, 0);
    assert.equal(t.store.todos('quero_eventos_venda').length, eventos);
  } finally { t.fechar(); }
});

test('regras puras: candidatos e validação da execução', () => {
  assert.equal(classificarCandidato({ pedido_status: 'CONFIRMADO', entregas: [{ status: 'ENTREGUE' }] }), null);
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [] }), null);
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [{ status: 'EM_ROTA' }] }), null);
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [{ status: 'ENTREGUE', devolucao_pendente: true }] }), null);
  assert.equal(classificarCandidato({ pedido_status: 'PARCIAL', entregas: [{ status: 'RECUSADA' }], pagamentos: [{ status: 'ESTORNADO' }] }), '');
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [{ status: 'ENTREGUE' }], pagamentos: [{ status: 'VALIDADO' }, { status: 'REGISTADO' }] }), 'Pagamentos por estornar: 2');
  assert.equal(lerModo(undefined), 'prever');
  assert.equal(validarExecucaoLote({ modo: 'lote', motivo: 'Limpeza', request_id: 'abcdef', limite: 99 }).limite, 20);
  assert.equal(validarExecucaoLote({ modo: 'lote', motivo: 'Limpeza', request_id: 'abcdef', limite: 0 }).limite, 6);
  assert.equal(validarExecucaoLote({ modo: 'lote', motivo: 'Limpeza', request_id: 'abcdef', limite: -3 }).limite, 6);
});

test('trava: reserva de stock ativa bloqueia o pedido (net RESERVA − LIBERACAO > 0 por produto)', () => {
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [{ status: 'ENTREGUE' }], reservas_ativas: true }), 'Reserva de stock ativa');
  assert.equal(classificarCandidato({ pedido_status: 'ENTREGUE', entregas: [{ status: 'ENTREGUE' }], reservas_ativas: false }), '');
  assert.equal(temReservaAtiva([{ produto_id: 'p', tipo: 'RESERVA', quantidade: 2 }, { produto_id: 'p', tipo: 'RESERVA_LIBERACAO', quantidade: 2 }]), false);
  assert.equal(temReservaAtiva([{ produto_id: 'p', tipo: 'RESERVA', quantidade: 2 }, { produto_id: 'p', tipo: 'RESERVA_LIBERACAO', quantidade: 1 }]), true);
  assert.equal(temReservaAtiva([{ produto_id: 'p', tipo: 'RESERVA', quantidade: 2 }, { produto_id: 'q', tipo: 'RESERVA_LIBERACAO', quantidade: 2 }]), true);
});

test('trava: pedido com reserva ativa aparece bloqueado e não é cancelado no lote', () => {
  const t = cenario(2);
  try {
    const item = t.store.todos('quero_pedido_itens').find((i) => i.pedido_id === t.pedidos[0]);
    assert.ok(item);
    // a venda direta reserva e liberta no armazém principal; uma reserva noutro local fica ativa
    const produto = t.store.todos('produtos')[0];
    assert.ok(produto);
    const outro = t.registros.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Cacuaco', tipo: 'ARMAZEM' });
    t.registros.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: outro.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
    t.registros.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: outro.id, tipo: 'RESERVA', quantidade: 1 }, { porServico: true, requestId: 'RES-TESTE-0001', definir: { origem_modulo: 'QUERO', origem_tipo: 'quero_pedido_itens', origem_id: item.id } });
    const p = t.quero.cancelarVendasLote(t.gestor1, {});
    assert.equal(p.alvos, 1);
    assert.equal(p.bloqueados?.[0]?.pedido_id, t.pedidos[0]);
    assert.equal(p.bloqueados?.[0]?.bloqueio, 'Reserva de stock ativa');
    const r = t.lote();
    assert.equal(r.concluidos?.length, 1);
    assert.equal(t.store.todos('quero_vendas').find((v) => v.pedido_id === t.pedidos[0])?.status, 'CONFIRMADA');
  } finally { t.fechar(); }
});
