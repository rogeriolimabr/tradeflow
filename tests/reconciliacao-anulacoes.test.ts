// T55f — reconciliação de anulações (réplica de reconciliarAnulacoesOlive): CANCELADA com reversão no livro passa a ANULADA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { classificarVenda, lerModoReconciliacao, validarExecucaoReconciliacao } from '../src/modulos/quero/reconciliacao.ts';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Rec = {
  modo: string; total_anuladas?: number; a_reclassificar?: number; ja_anuladas?: number; recuperadas?: number;
  // tipo-unknown: as ignoradas não são lidas nos testes
  ignoradas?: unknown[]; anuladas?: { venda_id: string }[] };

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 100 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): { pedido: { id: string } }; reconciliarAnulacoes(u: unknown, d: unknown): Rec } }).quero;
  const venda = (n: number) => {
    const pedidoId = quero.vendaDireta(t.gestor1, { request_id: `req-rc-000${n}`, cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 2 }] }).pedido.id;
    return t.store.todos('quero_vendas').find((v) => v.pedido_id === pedidoId)!;
  };
  const cancelar = (id: string) => { r.atualizar(t.gestor1, 'quero_vendas', id, { motivo_cancelamento: 'Cancelada por engano' }); r.executarAcao(t.gestor1, 'quero_vendas', id, 'cancelar'); };
  const exec = (extra = {}, usuario: object = t.gestor1) => quero.reconciliarAnulacoes(usuario, { modo: 'executar', motivo: 'Reconciliação de anulações', request_id: 'rec-0001', ...extra });
  return { ...t, quero, venda, cancelar, exec };
}

test('regra pura: só CANCELADA com reversão e saldo ≤ 0 se reclassifica', () => {
  const rec = { tipo: 'RECONHECIMENTO', valor: 3000 };
  const rev = { tipo: 'CANCELAMENTO_VENDA', valor: -3000 };
  assert.equal(classificarVenda({ status: 'CANCELADA', eventos: [rec, rev] }), 'reclassificar');
  assert.equal(classificarVenda({ status: 'CANCELADA', eventos: [rec] }), 'ignorar');
  assert.equal(classificarVenda({ status: 'CANCELADA', eventos: [rec, { tipo: 'CANCELAMENTO_VENDA', valor: -1000 }] }), 'ignorar');
  assert.equal(classificarVenda({ status: 'CONFIRMADA', eventos: [rec] }), 'ignorar');
  assert.equal(classificarVenda({ status: 'ANULADA', eventos: [rec, rev] }), 'ja_anulada');
  assert.equal(lerModoReconciliacao(undefined), 'prever');
  assert.throws(() => lerModoReconciliacao('tudo'), /Modo inválido/);
  assert.throws(() => validarExecucaoReconciliacao({ modo: 'executar', motivo: 'x', request_id: 'rec-0001' }), /mínimo 5/);
  assert.throws(() => validarExecucaoReconciliacao({ modo: 'executar', motivo: 'Motivo bom', request_id: 'a' }), /request_id/);
});

test('prever lista sem alterar; executar reclassifica sem eventos nem stock; repetir não muda nada', () => {
  const t = cenario();
  try {
    const v1 = t.venda(1); t.venda(2);
    t.cancelar(String(v1.id));
    const eventosAntes = t.store.todos('quero_eventos_venda').length;
    const movimentosAntes = t.store.todos('kubuka_movimentos_stock').length;
    const reembolsosAntes = t.store.todos('quero_reembolsos').length;
    const p = t.quero.reconciliarAnulacoes(t.gestor1, {});
    assert.equal(p.modo, 'prever'); assert.equal(p.a_reclassificar, 1); assert.equal(p.ja_anuladas, 0);
    assert.equal(p.anuladas?.[0]?.venda_id, v1.id);
    assert.equal(t.store.todos('quero_vendas').find((v) => v.id === v1.id)?.status, 'CANCELADA');
    const e = t.exec();
    assert.equal(e.recuperadas, 1);
    assert.equal(t.store.todos('quero_vendas').find((v) => v.id === v1.id)?.status, 'ANULADA');
    assert.equal(t.store.todos('quero_vendas').filter((v) => v.status === 'CONFIRMADA').length, 1);
    assert.equal(t.store.todos('quero_eventos_venda').length, eventosAntes);
    assert.equal(t.store.todos('kubuka_movimentos_stock').length, movimentosAntes);
    assert.equal(t.store.todos('quero_reembolsos').length, reembolsosAntes);
    const de = t.exec();
    assert.equal(de.recuperadas, 0); assert.equal(de.ja_anuladas, 1);
  } finally { t.fechar(); }
});

test('trava: só admin e gestor; modo inválido 400; motivo curto e request_id inválido 400; nada muda ao falhar', () => {
  const t = cenario();
  try {
    const v1 = t.venda(1);
    t.cancelar(String(v1.id));
    assert.ok(erroDe(() => t.exec({}, t.promotor1)).status >= 400);
    assert.equal(erroDe(() => t.quero.reconciliarAnulacoes(t.gestor1, { modo: 'tudo' })).status, 400);
    assert.equal(erroDe(() => t.exec({ motivo: 'x' })).status, 400);
    assert.equal(erroDe(() => t.exec({ request_id: 'a' })).status, 400);
    assert.equal(t.store.todos('quero_vendas').find((v) => v.id === v1.id)?.status, 'CANCELADA');
  } finally { t.fechar(); }
});
