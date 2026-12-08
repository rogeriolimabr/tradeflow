// T52 — pedidos a crédito e condições de pagamento (réplica de pedidoOlive/condicaoPagamentoOlive do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const armazem = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 100 });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const rascunho = (qtd = 3) => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'CREDITO' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: qtd, preco_unitario_kz: 1000 });
    return p;
  };
  return { ...t, r, cliente, rascunho };
}

test('trava: crédito exige prazo e limite positivos na condição', () => {
  const t = cenario();
  try {
    const base = { cliente_id: t.cliente.id, modalidade: 'CREDITO_PERMITIDO' };
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { ...base, prazo_dias: 30 })).status >= 400, 'sem limite');
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { ...base, limite_credito: 0, prazo_dias: 30 })).status >= 400, 'limite zero');
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { ...base, limite_credito: 5000 })).status >= 400, 'sem prazo');
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { ...base, prazo_dias: 30, limite_credito: 5000 });
  } finally { t.fechar(); }
});

test('trava: pedido a crédito sem condição de crédito em vigor é recusado', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.rascunho()).status >= 400);
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { cliente_id: t.cliente.id, modalidade: 'A_VISTA_APENAS' });
    assert.ok(erroDe(() => t.rascunho()).status >= 400, 'só a pronto não dá crédito');
  } finally { t.fechar(); }
});

test('trava: limite de crédito — o que está em aberto mais este pedido não passa do limite', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { cliente_id: t.cliente.id, modalidade: 'CREDITO_PERMITIDO', prazo_dias: 30, limite_credito: 5000 });
    const a = t.rascunho(3);
    const b = t.rascunho(3);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'confirmar');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', a.id).status, 'CONFIRMADO');
    const e = erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'confirmar'));
    assert.equal(e.status, 409);
    assert.match(e.message ?? JSON.stringify(e), /Limite de crédito/);
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', b.id).status, 'RASCUNHO');
    const c = t.rascunho(2);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', c.id, 'confirmar');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', c.id).status, 'CONFIRMADO', 'exatamente no limite passa');
  } finally { t.fechar(); }
});

test('trava: pedido a pronto não depende de condição', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.gestor1, 'quero_pedidos', { cliente_id: t.cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    assert.equal(p.status, 'RASCUNHO');
  } finally { t.fechar(); }
});

test('trava: o crédito em aberto desconta só os pagamentos VALIDADOS (registado não conta, estornado volta a contar)', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { cliente_id: t.cliente.id, modalidade: 'CREDITO_PERMITIDO', prazo_dias: 30, limite_credito: 5000 });
    const a = t.rascunho(3);
    const b = t.rascunho(3);
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'confirmar');
    const pag = t.r.criar(t.gestor1, 'quero_pagamentos', { pedido_id: a.id, valor: 2000, metodo: 'NUMERARIO' });
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'confirmar')).status, 409, 'pagamento só registado não liberta limite');
    t.r.executarAcao(t.admin, 'quero_pagamentos', pag.id, 'validar');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'confirmar'); // em aberto 1000 + 3000 ≤ 5000
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', b.id).status, 'CONFIRMADO');
    const c = t.rascunho(3);
    t.r.atualizar(t.admin, 'quero_pagamentos', pag.id, { estornado_motivo: 'Duplicado' });
    t.r.executarAcao(t.admin, 'quero_pagamentos', pag.id, 'estornar');
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', c.id, 'confirmar')).status, 409, 'estorno volta a contar');
  } finally { t.fechar(); }
});
