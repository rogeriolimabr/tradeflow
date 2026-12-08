// T52b — fluxo RASCUNHO → ENVIADO → APROVADO/REJEITADO (réplica de pedidoOlive submeter/aprovar/rejeitar): uma trava, um teste.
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
  const pedido = (comItens = true) => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    if (comItens) r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: 3, preco_unitario_kz: 1000 });
    return p;
  };
  const estado = (id: string) => r.obter(gestor1, 'quero_pedidos', id).status;
  return { ...t, r, cliente, pedido, estado, produtoId: produto.id };
}

test('trava: só se envia um rascunho completo (sem produtos não segue)', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', t.pedido(false).id, 'submeter')).status, 422);
    const p = t.pedido();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    assert.equal(t.estado(p.id), 'ENVIADO');
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter')).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pedido enviado fica congelado (cabeçalho e produtos)', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'quero_pedidos', p.id, { canal: 'LOJA' })).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: t.produtoId, quantidade: 1, preco_unitario_kz: 1 })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só a gestão aprova; aprova só o ENVIADO e carimba quem e quando', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar')).status >= 400, 'rascunho não aprova');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    assert.ok(erroDe(() => t.r.executarAcao(t.promotor1, 'quero_pedidos', p.id, 'aprovar')).status >= 400, 'promotor não aprova');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar');
    const a = t.r.obter(t.gestor1, 'quero_pedidos', p.id);
    assert.equal(a.status, 'APROVADO'); assert.equal(a.aprovado_por, t.gestor1.id); assert.ok(a.aprovado_em);
  } finally { t.fechar(); }
});

test('trava: rejeitar exige motivo, só gestão, só ENVIADO/APROVADO', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'rejeitar')).status >= 400, 'rascunho não se rejeita');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'rejeitar')).status >= 400, 'sem motivo');
    t.r.atualizar(t.gestor1, 'quero_pedidos', p.id, { motivo_cancelamento: 'Preço fora da tabela' });
    assert.ok(erroDe(() => t.r.executarAcao(t.promotor1, 'quero_pedidos', p.id, 'rejeitar')).status >= 400, 'promotor não rejeita');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'rejeitar');
    assert.equal(t.estado(p.id), 'REJEITADO');
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'confirmar')).status >= 400, 'rejeitado não confirma');
  } finally { t.fechar(); }
});

test('trava: o pedido aprovado confirma e o ENVIADO ainda se cancela', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'confirmar')).status >= 400, 'enviado ainda não confirma');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'confirmar');
    assert.equal(t.estado(p.id), 'CONFIRMADO');
    const q = t.pedido();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', q.id, 'submeter');
    t.r.atualizar(t.gestor1, 'quero_pedidos', q.id, { motivo_cancelamento: 'Cliente desistiu' });
    t.r.executarAcao(t.gestor1, 'quero_pedidos', q.id, 'cancelar');
    assert.equal(t.estado(q.id), 'CANCELADO');
  } finally { t.fechar(); }
});

test('trava: o limite de crédito conta os aprovados e volta a ser verificado ao aprovar', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'crm_condicoes_pagamento', { cliente_id: t.cliente.id, modalidade: 'CREDITO_PERMITIDO', prazo_dias: 30, limite_credito: 5000 });
    const credito = () => {
      const p = t.r.criar(t.gestor1, 'quero_pedidos', { cliente_id: t.cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'CREDITO' });
      t.r.criar(t.gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: t.produtoId, quantidade: 3, preco_unitario_kz: 1000 });
      return p;
    };
    const a = credito(); const b = credito();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'submeter');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'submeter');
    t.r.executarAcao(t.gestor1, 'quero_pedidos', a.id, 'aprovar');
    const e = erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', b.id, 'aprovar'));
    assert.equal(e.status, 409); assert.match(e.message ?? JSON.stringify(e), /Limite de crédito/);
    assert.equal(t.estado(b.id), 'ENVIADO');
  } finally { t.fechar(); }
});

test('trava (T53h): quem tem cadastro de equipa ativo fica limitado à matriz da sua função', () => {
  const t = cenario();
  try {
    const ligar = (u: { id: string; empresa_id: string | null }, funcao: string) => {
      const agora = new Date().toISOString();
      t.store.inserir('cadastros_equipa', { empresa_id: u.empresa_id, nome: `Pessoa ${u.id}`, email: `${u.id}@x.ao`, funcao, matricula: `M-${u.id}`, user_id: u.id, estado_convite: 'ACEITE', estado_acesso: 'ATIVO', criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 });
    };
    const p = t.pedido();
    t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'submeter');
    ligar(t.gestor1, 'VENDEDOR');
    const e = erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pedidos', p.id, 'aprovar'));
    assert.equal(e.status, 403);
    assert.equal(t.estado(p.id), 'ENVIADO');
  } finally { t.fechar(); }
});

test('trava (T53j): criar pedido, venda direta e entrega consultam a matriz da função', () => {
  const t = cenario();
  try {
    // tipo-unknown: o serviço quero não está tipado no ambiente de teste
    const quero = (t as unknown as { quero: { criarPedido(u: unknown, d: unknown): unknown; vendaDireta(u: unknown, d: unknown): unknown; novaEntrega(u: unknown, id: string): unknown } }).quero;
    const agora = new Date().toISOString();
    const ligar = (funcao: string) => t.store.inserir('cadastros_equipa', { empresa_id: t.gestor1.empresa_id, nome: 'Pessoa', email: 'p@x.ao', funcao, matricula: `M-${funcao}`, user_id: t.gestor1.id, estado_convite: 'ACEITE', estado_acesso: 'ATIVO', criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 });
    const p = t.pedido();
    ligar('ARMAZEM');
    assert.equal(erroDe(() => quero.criarPedido(t.gestor1, { request_id: 'req-matriz-1', itens: [] })).status, 403);
    assert.equal(erroDe(() => quero.vendaDireta(t.gestor1, { request_id: 'req-matriz-2', itens: [] })).status, 403);
    // ARMAZEM pode criar entregas: passa a matriz e só falha por o pedido não estar à espera de entrega (409)
    assert.equal(erroDe(() => quero.novaEntrega(t.gestor1, p.id)).status, 409);
  } finally { t.fechar(); }
});
