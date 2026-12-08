// T52c — aprovar reserva stock e carimba vencimento (réplica de pedidoOlive aprovar): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { vencimentoPedido, faltasDeStock } from '../src/modulos/quero/regras.js';

type ErroApi = { status: number; message?: string };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(stock: number | null = 5) {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const armazem = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  if (stock !== null) r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: stock });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const enviado = (qtd: number, pagamento = 'A_VISTA') => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: pagamento });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: qtd, preco_unitario_kz: 1000 });
    r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
    return p;
  };
  return { ...t, r, cliente, enviado };
}

test('trava: aprovar recusa se o stock disponível não chega', () => {
  const t = cenario(5);
  try {
    const p = t.enviado(6);
    const e = erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar'));
    assert.equal(e.status, 409); assert.match(e.message ?? JSON.stringify(e), /Stock disponível insuficiente/);
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', p.id).status, 'ENVIADO');
  } finally { t.fechar(); }
});

test('trava: o aprovado reserva stock — o seguinte só aprova com o que sobra', () => {
  const t = cenario(5);
  try {
    const a = t.enviado(3); const b = t.enviado(3);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'aprovar');
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'aprovar')).status, 409);
    t.r.atualizar(t.gestor1, 'quero_pedidos', a.id, { motivo_cancelamento: 'Cliente desistiu' });
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'cancelar');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'aprovar');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', b.id).status, 'APROVADO');
  } finally { t.fechar(); }
});

test('trava: stock nunca contado (saldo desconhecido) não bloqueia a aprovação', () => {
  const t = cenario(null);
  try {
    const p = t.enviado(50);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', p.id).status, 'APROVADO');
  } finally { t.fechar(); }
});

test('trava: a crédito, o vencimento é hoje + prazo da condição; à vista, a data do pedido', () => {
  const t = cenario(20);
  try {
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { cliente_id: t.cliente.id, modalidade: 'CREDITO_PERMITIDO', prazo_dias: 30, limite_credito: 100000 });
    const c = t.enviado(2, 'CREDITO'); const v = t.enviado(2);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', c.id, 'aprovar');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', v.id, 'aprovar');
    const ac = t.r.obter(t.gestor1, 'quero_pedidos', c.id); const av = t.r.obter(t.gestor1, 'quero_pedidos', v.id);
    assert.equal(ac.prazo_dias, 30);
    assert.equal(ac.data_vencimento, vencimentoPedido(30, ac.criado_em, ac.aprovado_em));
    assert.equal(av.prazo_dias, null);
    assert.equal(av.data_vencimento, String(av.criado_em).slice(0, 10));
    try { t.r.atualizar(t.gestor1, 'quero_pedidos', c.id, { data_vencimento: '2030-01-01' }); } catch { /* recusar também vale */ }
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', c.id).data_vencimento, ac.data_vencimento, 'vencimento só do servidor');
  } finally { t.fechar(); }
});

test('regras puras: vencimento e faltas de stock', () => {
  assert.equal(vencimentoPedido(30, '2026-12-01T10:00:00Z', '2026-12-08T10:00:00Z'), '2027-01-07');
  assert.equal(vencimentoPedido(0, '2026-12-01T10:00:00Z', '2026-12-08T10:00:00Z'), '2026-12-01');
  const f = faltasDeStock(new Map([['p1', 4], ['p2', 1]]), new Map([['p1', 5], ['p2', null]]), new Map([['p1', 2]]));
  assert.deepEqual(f, [{ produto_id: 'p1', necessario: 4, disponivel: 3 }]);
});
