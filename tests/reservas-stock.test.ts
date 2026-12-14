// T56j — reservas no livro de movimentos (réplica de mapearEfeitoStock do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(abertura: number | null = 10) {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const local = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  if (abertura !== null) r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: local.id, tipo: 'SALDO_ABERTURA', quantidade: abertura });
  let n = 0;
  // só o servidor grava reservas (origem preenchida), como o QUERO faz
  const mov = (tipo: string, quantidade: number) => r.criar(gestor1, 'kubuka_movimentos_stock', { empresa_id: gestor1.empresa_id, produto_id: produto.id, local_id: local.id, tipo, quantidade }, {
    porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'teste', origem_id: `linha-${++n}` },
  });
  const posicao = () => ({ ...(t.store.db.prepare('SELECT fisico, reservado, disponivel FROM kubuka_posicoes WHERE produto_id = ? AND local_id = ?').get(produto.id, local.id) as { fisico: number | null; reservado: number; disponivel: number | null }) });
  const saldo = () => (t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ? AND local_id = ?').get(produto.id, local.id) as { saldo: number | null }).saldo;
  return { ...t, r, produto, local, mov, posicao, saldo };
}

test('cenário do Base44: abertura 10, reserva 3, expedição 2, devolução 1 → físico 9, reservado 1, disponível 8', () => {
  const t = cenario(10);
  try {
    t.mov('RESERVA', 3); t.mov('SAIDA_VENDA', 2); t.mov('RESERVA_LIBERACAO', 2); t.mov('DEVOLUCAO', 1);
    assert.deepEqual(t.posicao(), { fisico: 9, reservado: 1, disponivel: 8 });
    assert.equal(t.saldo(), 9); // a vista de saldos é só o físico
  } finally { t.fechar(); }
});

test('trava: reservar só até ao disponível; libertar só até ao reservado', () => {
  const t = cenario(10);
  try {
    t.mov('RESERVA', 8);
    assert.match(String(erroDe(() => t.mov('RESERVA', 3)).message ?? ''), /insuficiente|reservar/i);
    assert.ok(erroDe(() => t.mov('RESERVA_LIBERACAO', 9)).status >= 400);
    t.mov('RESERVA_LIBERACAO', 8);
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
  } finally { t.fechar(); }
});

test('trava: sem contagem de abertura o saldo é desconhecido e reservar não bloqueia; libertar sem reserva é recusado', () => {
  const t = cenario(null);
  try {
    t.mov('RESERVA', 4);
    assert.deepEqual(t.posicao(), { fisico: null, reservado: 4, disponivel: null });
    assert.equal(t.saldo(), null);
    assert.ok(erroDe(() => t.mov('RESERVA_LIBERACAO', 5)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pessoa não regista reservas à mão e o mesmo item não reserva duas vezes', () => {
  const t = cenario(10);
  try {
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 })).status >= 400);
    t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { empresa_id: t.gestor1.empresa_id, produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 }, { porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'x', origem_id: 'mesmo' } });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { empresa_id: t.gestor1.empresa_id, produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 }, { porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'x', origem_id: 'mesmo' } })).status >= 400);
  } finally { t.fechar(); }
});

// ---- ligação ao pedido (aprovar reserva, confirmar/rejeitar/cancelar libertam) ----
function cenarioPedido(stock: number | null = 10) {
  const t = cenario(stock);
  const { r, gestor1, produto } = t;
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const enviado = (qtd: number) => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: qtd, preco_unitario_kz: 1000 });
    r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
    return p;
  };
  const acao = (id: string, nome: string) => r.executarAcao(gestor1, 'quero_pedidos', id, nome);
  const motivo = (id: string) => r.atualizar(gestor1, 'quero_pedidos', id, { motivo_cancelamento: 'Cliente desistiu' });
  return { ...t, enviado, acao, motivo };
}

test('aprovar escreve a reserva no livro; o seguinte só aprova com o disponível que sobra', () => {
  const t = cenarioPedido(5);
  try {
    const a = t.enviado(3); const b = t.enviado(3);
    t.acao(a.id, 'aprovar');
    assert.deepEqual(t.posicao(), { fisico: 5, reservado: 3, disponivel: 2 });
    assert.equal(erroDe(() => t.acao(b.id, 'aprovar')).status, 409);
    assert.equal(t.posicao().reservado, 3); // a recusa não deixou reserva
  } finally { t.fechar(); }
});

test('a consulta de saldos devolve físico, reservado e disponível (a página de stock mostra-os)', () => {
  const t = cenarioPedido(10);
  try {
    t.acao(t.enviado(4).id, 'aprovar');
    // tipo-unknown: o serviço kubuka é JS sem tipos; só se lê o resultado da consulta
    const servico = (t as unknown as { kubuka: { saldos: (u: typeof t.gestor1) => { produto_id: string; saldo: number; reservado: number; disponivel: number }[] } }).kubuka;
    const l = servico.saldos(t.gestor1).find((x) => x.produto_id === t.produto.id);
    assert.ok(l);
    assert.equal(l.saldo, 10); assert.equal(l.reservado, 4); assert.equal(l.disponivel, 6);
  } finally { t.fechar(); }
});

test('cancelar e rejeitar libertam a reserva; confirmar troca a reserva pela baixa da entrega', () => {
  const t = cenarioPedido(10);
  try {
    const a = t.enviado(4); t.acao(a.id, 'aprovar'); t.motivo(a.id); t.acao(a.id, 'cancelar');
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
    const b = t.enviado(2); t.acao(b.id, 'aprovar'); t.motivo(b.id); t.acao(b.id, 'rejeitar');
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
    const c = t.enviado(3); t.acao(c.id, 'aprovar');
    assert.equal(t.posicao().reservado, 3);
    t.acao(c.id, 'confirmar'); // planeia a entrega e baixa o stock
    assert.deepEqual(t.posicao(), { fisico: 7, reservado: 0, disponivel: 7 });
  } finally { t.fechar(); }
});

test('sem contagem de abertura o pedido aprova (saldo desconhecido): reserva no livro e físico continua desconhecido', () => {
  const t = cenarioPedido(null);
  try {
    const p = t.enviado(2);
    t.acao(p.id, 'aprovar');
    assert.deepEqual(t.posicao(), { fisico: null, reservado: 2, disponivel: null });
    t.motivo(p.id); t.acao(p.id, 'cancelar');
    assert.deepEqual(t.posicao(), { fisico: null, reservado: 0, disponivel: null });
  } finally { t.fechar(); }
});

test('anular um pedido aprovado liberta a reserva (e repetir não liberta duas vezes)', () => {
  const t = cenarioPedido(10);
  try {
    const p = t.enviado(4); t.acao(p.id, 'aprovar');
    assert.equal(t.posicao().reservado, 4);
    // tipo-unknown: o serviço quero é JS sem tipos; só se chama anularPedido
    const quero = (t as unknown as { quero: { anularPedido(u: unknown, d: unknown): unknown } }).quero;
    const corpo = { pedido_id: p.id, motivo: 'Cliente desistiu', request_id: 'req-anular-0001' };
    quero.anularPedido(t.gestor1, corpo);
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
    quero.anularPedido(t.gestor1, corpo); // reenvio
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
  } finally { t.fechar(); }
});
