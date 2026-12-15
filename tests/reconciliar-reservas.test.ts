// Issue #241 — pedidos APROVADOS antes do esquema 570 ficam sem reserva no livro: serviço quero.reconciliarReservas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Rec = { modo: string; pedidos_afetados: number; linhas_em_falta: number; reservadas: number; sem_disponivel: number };

function cenario(stock: number) {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const local = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: local.id, tipo: 'SALDO_ABERTURA', quantidade: stock });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { reconciliarReservas(u: unknown, d: unknown): Rec } }).quero;
  // pedido já APROVADO mas sem reserva no livro (como os aprovados antes do esquema 570)
  const legado = (qtd: number) => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: qtd, preco_unitario_kz: 1000 });
    r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
    r.atualizar(gestor1, 'quero_pedidos', p.id, {}, { porServico: true, definir: { status: 'APROVADO', aprovado_por: gestor1.id, aprovado_em: new Date().toISOString() } });
    return p;
  };
  const reservado = () => (t.store.db.prepare('SELECT reservado FROM kubuka_posicoes WHERE produto_id = ? AND local_id = ?').get(produto.id, local.id) as { reservado: number }).reservado;
  return { ...t, quero, legado, reservado };
}

test('prever lista as linhas sem reserva e não grava nada', () => {
  const t = cenario(10);
  try {
    t.legado(3);
    const p = t.quero.reconciliarReservas(t.gestor1, {});
    assert.equal(p.modo, 'prever'); assert.equal(p.pedidos_afetados, 1); assert.equal(p.linhas_em_falta, 1); assert.equal(p.reservadas, 0);
    assert.equal(t.reservado(), 0);
  } finally { t.fechar(); }
});

test('executar grava a reserva em falta; repetir não duplica', () => {
  const t = cenario(10);
  try {
    t.legado(3);
    const e = t.quero.reconciliarReservas(t.gestor1, { modo: 'executar' });
    assert.equal(e.reservadas, 1); assert.equal(e.sem_disponivel, 0);
    assert.equal(t.reservado(), 3);
    const outra = t.quero.reconciliarReservas(t.gestor1, { modo: 'executar' });
    assert.equal(outra.linhas_em_falta, 0); assert.equal(outra.reservadas, 0);
    assert.equal(t.reservado(), 3);
  } finally { t.fechar(); }
});

test('nunca reserva acima do disponível: a linha que não cabe fica em sem_disponivel', () => {
  const t = cenario(5);
  try {
    t.legado(3); t.legado(3);
    const e = t.quero.reconciliarReservas(t.gestor1, { modo: 'executar' });
    assert.equal(e.reservadas, 1); assert.equal(e.sem_disponivel, 1);
    assert.equal(t.reservado(), 3);
  } finally { t.fechar(); }
});

test('só admin/gestor; modo inválido é 400', () => {
  const t = cenario(10);
  try {
    assert.ok(erroDe(() => t.quero.reconciliarReservas(t.promotor1, {})).status >= 403);
    assert.equal(erroDe(() => t.quero.reconciliarReservas(t.gestor1, { modo: 'tudo' })).status, 400);
  } finally { t.fechar(); }
});
