// Fluxo QUERO → CRM → Catálogo → KubuKa → histórico, sem duplicar nada e sem inventar valores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe } from './ajuda.js';

function cenario({ abertura = 10, preco = 1500 } = {}) {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: preco });
  const armazem = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  if (abertura !== null) r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: abertura });
  const saldo = () => t.kubuka.saldos(gestor1).find((s) => s.produto_id === produto.id)?.saldo ?? null;
  const pedir = (extra = {}) => t.quero.criarPedido(gestor1, {
    request_id: `req-${Math.random().toString(36).slice(2, 10)}`, canal: 'WHATSAPP',
    cliente: { nome: 'Salão Bermar', telefone: '923 000 111' }, itens: [{ codigo: 'FULA1L', quantidade: 3 }], ...extra,
  });
  return { ...t, r, produto, armazem, saldo, pedir };
}

test('pedido completo: cria cliente uma vez, baixa stock, cria entrega e escreve no histórico', () => {
  const t = cenario();
  try {
    const p1 = t.pedir();
    assert.equal(p1.status, 'CONFIRMADO');
    assert.equal(p1._cliente_reutilizado, false);
    assert.equal(p1._total_kz, 4500, 'preço de tabela do catálogo');
    assert.equal(t.saldo(), 7);
    const p2 = t.pedir({ cliente: { nome: 'Bermar (outro nome)', telefone: '+244923000111' } });
    assert.equal(p2._cliente_reutilizado, true, 'mesmo telefone noutro formato = mesmo cliente');
    assert.equal(p2.cliente_id, p1.cliente_id);
    assert.equal(t.r.listar(t.gestor1, 'crm_clientes').total, 1);
    assert.equal(t.r.obter(t.gestor1, 'crm_clientes', p1.cliente_id).origem, 'QUERO');
    assert.equal(t.saldo(), 4);
    const entregas = t.r.listar(t.gestor1, 'kubuka_entregas').itens;
    assert.equal(entregas.length, 2);
    assert.equal(entregas[0].status, 'PLANEADA');
    const historico = t.r.listar(t.gestor1, 'crm_interacoes', { cliente_id: p1.cliente_id }).itens;
    assert.deepEqual(historico.map((h) => h.tipo), ['PEDIDO', 'PEDIDO']);
    const vendas = t.store.db.prepare('SELECT pedidos, valor_kz FROM tf_vendas_quero').get();
    assert.deepEqual({ ...vendas }, { pedidos: 2, valor_kz: 9000 }, 'o TradeFlow lê as vendas sem copiar dados');
  } finally { t.fechar(); }
});

test('o mesmo envio (request_id) devolve o mesmo pedido e não baixa duas vezes', () => {
  const t = cenario();
  try {
    const corpo = { request_id: 'whatsapp-msg-000123', cliente: { nome: 'Ana', nif: '5000123456' }, itens: [{ codigo: '5601234567894', quantidade: 2 }] };
    const a = t.quero.criarPedido(t.gestor1, corpo);
    const b = t.quero.criarPedido(t.gestor1, corpo);
    assert.equal(b.id, a.id);
    assert.equal(b._repetido, true);
    assert.equal(t.r.listar(t.gestor1, 'quero_pedidos').total, 1);
    assert.equal(t.saldo(), 8);
  } finally { t.fechar(); }
});

test('produto fora do catálogo recusa o pedido inteiro — nada fica gravado (nem o cliente)', () => {
  const t = cenario();
  try {
    const e = erroDe(() => t.pedir({ itens: [{ codigo: 'FULA1L', quantidade: 1 }, { codigo: 'NAO-EXISTE', quantidade: 1 }] }));
    assert.equal(e.status, 422);
    assert.match(e.message, /não existe no catálogo/);
    assert.equal(t.r.listar(t.gestor1, 'crm_clientes').total, 0);
    assert.equal(t.r.listar(t.gestor1, 'quero_pedidos').total, 0);
    assert.equal(t.saldo(), 10);
  } finally { t.fechar(); }
});

test('stock: saída maior que o saldo conhecido é recusada; stock nunca contado deixa baixar (saldo desconhecido)', () => {
  const t = cenario({ abertura: 2 });
  try {
    const e = erroDe(() => t.pedir());
    assert.equal(e.status, 409);
    assert.match(e.message, /Stock insuficiente/);
    assert.equal(t.r.listar(t.gestor1, 'quero_pedidos').total, 0, 'transação desfeita');
  } finally { t.fechar(); }
  const u = cenario({ abertura: null });
  try {
    assert.equal(u.pedir().status, 'CONFIRMADO');
    assert.equal(u.saldo(), null, 'sem contagem de abertura o saldo continua desconhecido');
  } finally { u.fechar(); }
});

test('sem preço (nem enviado nem de tabela) o pedido fica rascunho e diz o que falta', () => {
  const t = cenario({ preco: null });
  try {
    const p = t.pedir();
    assert.equal(p.status ?? 'RASCUNHO', 'RASCUNHO');
    assert.deepEqual(p._faltas, ['Há produtos sem preço.']);
    assert.equal(p._total_kz, null);
    assert.equal(t.saldo(), 10, 'rascunho não mexe no stock');
    assert.match(erroDe(() => t.quero.confirmar(t.gestor1, p.id)).message, /sem preço/);
  } finally { t.fechar(); }
});

test('entrega: em rota, recusa parcial exige motivo, devolve stock e permite nova entrega do que falta', () => {
  const t = cenario();
  try {
    const p = t.pedir();
    const [ent] = t.r.listar(t.gestor1, 'kubuka_entregas').itens;
    t.kubuka.sair(t.gestor1, ent.id);
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', p.id).status, 'EM_ENTREGA');
    const [linha] = t.r.listar(t.gestor1, 'kubuka_entrega_itens', { entrega_id: ent.id }).itens;
    t.r.atualizar(t.gestor1, 'kubuka_entrega_itens', linha.id, { quantidade_recusada: 1 });
    assert.equal(erroDe(() => t.kubuka.entregar(t.gestor1, ent.id)).status, 422, 'recusa sem motivo');
    t.r.atualizar(t.gestor1, 'kubuka_entregas', ent.id, { motivo: '1 garrafa partida' });
    assert.equal(t.kubuka.entregar(t.gestor1, ent.id).status, 'PARCIAL');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', p.id).status, 'PARCIAL');
    assert.equal(t.saldo(), 8, '1 unidade voltou ao armazém');
    const nova = t.quero.novaEntrega(t.gestor1, p.id);
    const [l2] = t.r.listar(t.gestor1, 'kubuka_entrega_itens', { entrega_id: nova.id }).itens;
    assert.equal(l2.quantidade_prevista, 1, 'só o que falta');
    t.kubuka.sair(t.gestor1, nova.id);
    assert.equal(t.kubuka.entregar(t.gestor1, nova.id).status, 'ENTREGUE');
    assert.equal(t.r.obter(t.gestor1, 'quero_pedidos', p.id).status, 'ENTREGUE');
    assert.equal(t.saldo(), 7);
    const tipos = t.r.listar(t.gestor1, 'crm_interacoes', { cliente_id: p.cliente_id }).itens.map((h) => h.tipo).sort();
    assert.deepEqual(tipos, ['ENTREGA', 'ENTREGA', 'PEDIDO']);
  } finally { t.fechar(); }
});

test('cancelar pedido confirmado cancela a entrega planeada e devolve o stock; movimentos nunca se alteram', () => {
  const t = cenario();
  try {
    const p = t.pedir();
    assert.equal(erroDe(() => t.quero.cancelar(t.gestor1, p.id)).status, 422, 'sem motivo');
    t.r.atualizar(t.gestor1, 'quero_pedidos', p.id, { motivo_cancelamento: 'Cliente desistiu' });
    assert.equal(t.quero.cancelar(t.gestor1, p.id).status, 'CANCELADO');
    assert.equal(t.saldo(), 10);
    assert.equal(t.r.listar(t.gestor1, 'kubuka_entregas').itens[0].status, 'CANCELADA');
    const [mov] = t.r.listar(t.gestor1, 'kubuka_movimentos_stock').itens;
    assert.equal(erroDe(() => t.r.atualizar(t.gestor1, 'kubuka_movimentos_stock', mov.id, { motivo: 'x' })).status, 403, 'gestor não edita o livro');
    assert.equal(erroDe(() => t.r.atualizar(t.admin, 'kubuka_movimentos_stock', mov.id, { motivo: 'x' })).status, 409, 'nem o admin');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: t.produto.id, quantidade: 1 })).status, 422, 'itens bloqueados');
  } finally { t.fechar(); }
});

test('CRM: o mesmo telefone ou NIF noutro formato é recusado com mensagem clara', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão A', telefone: '923 000 111', nif: '500-012.3456' });
    const e = erroDe(() => t.r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão B', telefone: '00244923000111' }));
    assert.match(e.detalhes.erros.telefone, /Já existe o cliente "Salão A"/);
    assert.match(erroDe(() => t.r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão C', nif: '5000123456' })).detalhes.erros.nif, /NIF/);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'crm_clientes', { nome: 'Sem contacto' })).detalhes.erros.telefone);
    assert.ok(t.r.criar(t.gestor1, 'crm_clientes', { nome: 'Prospect', codigo: 'OLV-000109' }).id, 'o código também identifica');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'crm_interacoes', { cliente_id: t.r.listar(t.gestor1, 'crm_clientes').itens[0].id, tipo: 'PEDIDO', resumo: 'falso' })).status, 422);
  } finally { t.fechar(); }
});
