// T55b — venda direta (réplica de registrarVendaOlive): pedido, stock, entrega e venda no mesmo ato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Venda = { pedido: { id: string; status: string }; venda: { valor_reconhecido: number; status: string }; _repetido?: boolean };

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): Venda } }).quero;
  const vender = (extra = {}, usuario: object = t.gestor1) => quero.vendaDireta(usuario, { request_id: 'req-vd-0001', cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 4 }], ...extra });
  return { ...t, produto, cliente, vender };
}

test('trava: venda direta confirma pedido, baixa stock, entrega e reconhece a venda; reenvio não duplica', () => {
  const t = cenario();
  try {
    const a = t.vender();
    assert.equal(a.venda.status, 'CONFIRMADA'); assert.equal(a.venda.valor_reconhecido, 6000);
    assert.equal(t.store.todos('quero_vendas').length, 1);
    const entrega = t.store.todos('kubuka_entregas')[0] ?? { status: '', recebedor: '' };
    assert.equal(entrega.status, 'ENTREGUE'); assert.equal(entrega.recebedor, 'Salão Bermar');
    const saldo = t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ?').get(t.produto.id) as { saldo: number };
    assert.equal(saldo.saldo, 6);
    const b = t.vender();
    assert.equal(b._repetido, true); assert.equal(t.store.todos('quero_vendas').length, 1);
  } finally { t.fechar(); }
});

test('trava: stock insuficiente recusa tudo (409), promotor não vende (403) e cliente inexistente dá 404', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.vender({ request_id: 'req-vd-0002', itens: [{ produto_id: t.produto.id, quantidade: 99 }] })).status, 409);
    assert.equal(t.store.todos('quero_vendas').length, 0);
    assert.ok(erroDe(() => t.vender({ request_id: 'req-vd-0003' }, t.promotor1)).status >= 400);
    assert.equal(erroDe(() => t.vender({ request_id: 'req-vd-0004', cliente_id: 'nao-existe' })).status, 404);
  } finally { t.fechar(); }
});

test('T55g: entradas HTTP do QUERO — forma validada, regras ficam nos serviços', async () => {
  const e = await import('../src/modulos/quero/entradas-http.ts');
  assert.equal(e.EntradaVendaDireta.safeParse({ request_id: 'req-1', itens: [] }).success, false);
  assert.equal(e.EntradaVendaDireta.safeParse({ request_id: 'req-1', itens: [{ produto_id: 'p', quantidade: 0 }] }).success, false);
  assert.equal(e.EntradaVendaDireta.safeParse({ request_id: 'req-1', itens: [{ produto_id: 'p', quantidade: 2, preco_unitario_kz: 1.5 }] }).success, false);
  assert.equal(e.EntradaVendaDireta.safeParse({ request_id: 'req-1', itens: [{ produto_id: 'p', quantidade: 2 }] }).success, true);
  assert.equal(e.EntradaAnularPedido.safeParse({ motivo: 'x' }).success, false);
  assert.equal(e.EntradaCancelarLote.safeParse({ modo: 'tudo' }).success, false);
  assert.equal(e.EntradaCancelarLote.safeParse({ limite: 21 }).success, false);
  assert.equal(e.EntradaCancelarLote.safeParse({ modo: 'selecao', pedido_ids: ['a'] }).success, true);
  assert.equal(e.EntradaReconciliar.safeParse({ modo: 'lote' }).success, false);
  assert.equal(e.EntradaReconciliar.safeParse({}).success, true);
});
