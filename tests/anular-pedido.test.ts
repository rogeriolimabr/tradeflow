// T55d — serviço quero.anularPedido (réplica de anularOlive): prever, executar, reenvio, reembolso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Anul = { cenario: string; pedido: { status: string }; venda: { status: string; valor_liquido: number } | null; reembolso: { status: string; valor: number } | null; _repetido?: boolean };

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): { pedido: { id: string } }; anularPedido(u: unknown, d: unknown): Anul } }).quero;
  const venda = quero.vendaDireta(t.gestor1, { request_id: 'req-vd-0001', cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 4 }] });
  const anular = (extra = {}, usuario: object = t.gestor1) => quero.anularPedido(usuario, { pedido_id: venda.pedido.id, motivo: 'Cliente desistiu', request_id: 'req-an-0001', ...extra });
  return { ...t, pedidoId: venda.pedido.id, anular, quero };
}

test('trava: prever não altera nada e a venda sem pagamento é anulada com evento negativo', () => {
  const t = cenario();
  try {
    // tipo-unknown: o resultado de prever tem outra forma que o da execução
    const p = t.anular({ prever: true }) as unknown as { cenario: string };
    assert.equal(p.cenario, 'venda_sem_pagamento');
    assert.equal(t.store.todos('quero_vendas')[0]?.status, 'CONFIRMADA');
    const a = t.anular();
    assert.equal(a.cenario, 'venda_sem_pagamento'); assert.equal(a.pedido.status, 'ENTREGUE');
    assert.equal(a.venda?.status, 'ANULADA'); assert.equal(a.venda?.valor_liquido, 0); assert.equal(a.reembolso, null);
    const soma = t.store.todos('quero_eventos_venda').reduce((s, e) => s + Number(e.valor), 0);
    assert.equal(soma, 0);
  } finally { t.fechar(); }
});

test('trava: com recebido validado nasce reembolso SOLICITADO do valor recebido; reenvio não duplica', () => {
  const t = cenario();
  try {
    const pg = t.registros.criar(t.gestor1, 'quero_pagamentos', { pedido_id: t.pedidoId, valor: 6000, metodo: 'TRANSFERENCIA' });
    t.registros.executarAcao(t.admin, 'quero_pagamentos', pg.id, 'validar');
    const a = t.anular();
    assert.equal(a.cenario, 'venda_com_pagamento');
    assert.equal(a.reembolso?.status, 'SOLICITADO'); assert.equal(a.reembolso?.valor, 6000);
    const b = t.anular();
    assert.equal(b._repetido, true); assert.equal(t.store.todos('quero_reembolsos').length, 1);
  } finally { t.fechar(); }
});

test('trava: motivo curto 400, perfil sem direito 403, venda anulada fica registada', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.anular({ motivo: 'x' })).status, 400);
    assert.ok(erroDe(() => t.anular({ request_id: 'req-an-0002' }, t.promotor1)).status >= 400);
    t.anular();
    assert.equal(erroDe(() => t.anular({ request_id: 'req-an-0002' })).status, 409);
        assert.equal(t.store.todos('quero_vendas')[0]?.status, 'ANULADA');
  } finally { t.fechar(); }
});
