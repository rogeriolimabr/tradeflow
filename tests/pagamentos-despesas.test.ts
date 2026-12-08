// T54a — pagamentos e despesas (réplica de pagamentoOlive e despesaOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { saldoPedido, coberturaReembolsos } from '../src/modulos/quero/recursos/financeiro.ts';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const pedido = (qtd = 10, estado: 'RASCUNHO' | 'ENVIADO' = 'ENVIADO') => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: qtd, preco_unitario_kz: 1000 });
    if (estado === 'ENVIADO') r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
    return p;
  };
  const pagar = (p: { id: string }, valor: number, extra = {}) => r.criar(gestor1, 'quero_pagamentos', { pedido_id: p.id, valor, metodo: 'TRANSFERENCIA', ...extra });
  return { ...t, r, pedido, pagar, cliente };
}

test('trava: pagamento nasce REGISTADO, com número e cliente do pedido; Kz inteiro >= 1; método obrigatório', () => {
  const t = cenario();
  try {
    const p = t.pedido(); const g = t.pagar(p, 4000, { status: 'VALIDADO', cliente_nome: 'falso', numero: 'X' });
    assert.equal(g.status, 'REGISTADO'); assert.equal(g.cliente_nome, 'Salão Bermar'); assert.equal(g.numero, 'PG-000001');
    assert.equal(t.pagar(p, 1000).numero, 'PG-000002');
    assert.ok(erroDe(() => t.pagar(p, 0)).detalhes?.erros.valor);
    assert.ok(erroDe(() => t.pagar(p, 10.5)).detalhes?.erros.valor);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'quero_pagamentos', { pedido_id: p.id, valor: 10 })).detalhes?.erros.metodo);
  } finally { t.fechar(); }
});

test('trava: pedido em rascunho não aceita pagamento (409)', () => {
  const t = cenario();
  try { assert.equal(erroDe(() => t.pagar(t.pedido(10, 'RASCUNHO'), 100)).status, 409); } finally { t.fechar(); }
});

test('trava: o valor não pode exceder o saldo em aberto; estornado liberta saldo', () => {
  const t = cenario();
  try {
    const p = t.pedido(10); // total 10 000 Kz
    t.pagar(p, 7000);
    assert.equal(erroDe(() => t.pagar(p, 3001)).status, 409);
    const ult = t.pagar(p, 3000);
    assert.equal(erroDe(() => t.pagar(p, 1)).status, 409);
    t.r.atualizar(t.admin, 'quero_pagamentos', ult.id, { estornado_motivo: 'Erro de digitação' });
    t.r.executarAcao(t.admin, 'quero_pagamentos', ult.id, 'estornar');
    t.pagar(p, 3000);
    assert.equal(saldoPedido(10000, [{ valor: 7000, status: 'REGISTADO' }, { valor: 3000, status: 'ESTORNADO' }]), 3000);
  } finally { t.fechar(); }
});

test('trava: valor, pedido, data e método do pagamento não mudam', () => {
  const t = cenario();
  try {
    const p = t.pedido(); const g = t.pagar(p, 1000);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'quero_pagamentos', g.id, { valor: 2000 })).detalhes?.erros.valor);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'quero_pagamentos', g.id, { metodo: 'NUMERARIO' })).detalhes?.erros.metodo);
    assert.equal(t.r.atualizar(t.gestor1, 'quero_pagamentos', g.id, { referencia: 'REF-1' }).referencia, 'REF-1');
  } finally { t.fechar(); }
});

test('trava: só o administrador valida e estorna; validar carimba quem e quando; estorno exige motivo', () => {
  const t = cenario();
  try {
    const p = t.pedido(); const g = t.pagar(p, 1000);
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pagamentos', g.id, 'validar')).status, 403);
    t.r.executarAcao(t.admin, 'quero_pagamentos', g.id, 'validar');
    const v = t.r.obter(t.admin, 'quero_pagamentos', g.id);
    assert.equal(v.status, 'VALIDADO'); assert.equal(v.validado_por, 'u-admin'); assert.ok(v.validado_em);
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_pagamentos', g.id, 'validar')).status, 403); // já validado
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_pagamentos', g.id, 'estornar')).status, 403); // sem motivo
    t.r.atualizar(t.admin, 'quero_pagamentos', g.id, { estornado_motivo: 'Duplicado' });
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_pagamentos', g.id, 'estornar')).status, 403);
    t.r.executarAcao(t.admin, 'quero_pagamentos', g.id, 'estornar');
    const e = t.r.obter(t.admin, 'quero_pagamentos', g.id);
    assert.equal(e.status, 'ESTORNADO'); assert.ok(e.estornado_em);
    assert.ok(erroDe(() => t.r.atualizar(t.admin, 'quero_pagamentos', g.id, { observacoes: 'x' })).detalhes?.erros.observacoes);
  } finally { t.fechar(); }
});

test('trava: pagamento não se arquiva; promotor e cliente sem acesso; reenvio (request_id) não duplica', () => {
  const t = cenario();
  try {
    const p = t.pedido(); const g = t.pagar(p, 1000, { request_id: 'rq-1' });
    assert.equal(erroDe(() => t.r.arquivar(t.admin, 'quero_pagamentos', g.id)).status, 422);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'quero_pagamentos', { pedido_id: p.id, valor: 10, metodo: 'OUTRO' })).status, 403);
    assert.ok(erroDe(() => t.pagar(p, 1000, { request_id: 'rq-1' })).status >= 400);
    assert.equal(t.r.listar(t.admin, 'quero_pagamentos', {}).itens.length, 1);
  } finally { t.fechar(); }
});

test('regra pura: estorno bloqueado se os recebimentos validados não cobrem os reembolsos (confirmados + comprometidos)', () => {
  const pags = [{ id: 'a', valor: 6000, status: 'VALIDADO' }, { id: 'b', valor: 4000, status: 'VALIDADO' }];
  const reemb = [{ valor: 3000, status: 'CONFIRMADO' }, { valor: 2000, status: 'SOLICITADO' }, { valor: 9000, status: 'ANULADO' }];
  const c = coberturaReembolsos(pags[1]!, pags, reemb);
  assert.deepEqual([c.recebidoApos, c.confirmado, c.comprometido, c.exigido, c.deficit], [6000, 3000, 2000, 5000, 0]);
  assert.equal(coberturaReembolsos(pags[0]!, pags, reemb).deficit, 1000);
});

test('trava: despesa exige descrição, categoria, data e valor > 0 inteiro; nasce REGISTADA', () => {
  const t = cenario();
  try {
    const base = { descricao: 'Combustível', categoria: 'FROTA', valor: 5000, data: '2026-12-01' };
    const d = t.r.criar(t.gestor1, 'quero_despesas', { ...base, status: 'CONTABILIZADA' });
    assert.equal(d.status, 'REGISTADA');
    for (const k of ['descricao', 'categoria', 'valor', 'data'] as const) {
      const { [k]: _fora, ...resto } = base; void _fora;
      assert.ok(erroDe(() => t.r.criar(t.gestor1, 'quero_despesas', resto)).detalhes?.erros[k], k);
    }
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'quero_despesas', { ...base, valor: 0 })).detalhes?.erros.valor);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'quero_despesas', base)).status, 403);
  } finally { t.fechar(); }
});

test('trava: despesa contabilizada só muda com correção (motivo obrigatório, fica no texto)', () => {
  const t = cenario();
  try {
    const d = t.r.criar(t.gestor1, 'quero_despesas', { descricao: 'Peças', categoria: 'FROTA', valor: 5000, data: '2026-12-01', observacoes: 'NF 12' });
    assert.equal(t.r.atualizar(t.gestor1, 'quero_despesas', d.id, { valor: 5500 }).valor, 5500); // registada edita-se
    t.store.substituir('quero_despesas', { ...t.store.obter('quero_despesas', d.id)!, status: 'CONTABILIZADA' });
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'quero_despesas', d.id, { valor: 6000 })).detalhes?.erros.motivo_correcao);
    const c = t.r.atualizar(t.gestor1, 'quero_despesas', d.id, { valor: 6000, motivo_correcao: 'Valor da fatura' });
    assert.equal(c.valor, 6000); assert.match(String(c.observacoes), /NF 12 \[CORREÇÃO \d{4}-\d{2}-\d{2}: Valor da fatura\]/); assert.ok(!c.motivo_correcao);
  } finally { t.fechar(); }
});

test('trava (T53k): o estorno consulta a matriz da função; FINANCEIRO estorna, COORDENADORA não, sem cadastro vale só o perfil', () => {
  const t = cenario();
  try {
    const adm = { ...t.admin, empresa_id: t.emp1.id }; // administrador da empresa 1 (o do cenário não tem empresa)
    const agora = new Date().toISOString();
    const ligar = (funcao: string) => t.store.inserir('cadastros_equipa', { empresa_id: adm.empresa_id, nome: 'Pessoa', email: 'a@x.ao', funcao, matricula: `M-${funcao}`, user_id: adm.id, estado_convite: 'ACEITE', estado_acesso: 'ATIVO', criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 });
    const p = t.pedido();
    const g1 = t.pagar(p, 1000); const g2 = t.pagar(p, 1000);
    for (const g of [g1, g2]) t.r.atualizar(adm, 'quero_pagamentos', g.id, { estornado_motivo: 'Erro de digitação' });
    const cad = ligar('COORDENADORA');
    assert.equal(erroDe(() => t.r.executarAcao(adm, 'quero_pagamentos', g1.id, 'estornar')).status, 403);
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'FINANCEIRO' });
    t.r.executarAcao(adm, 'quero_pagamentos', g1.id, 'estornar');
    assert.equal(t.store.obter('quero_pagamentos', g1.id)?.status, 'ESTORNADO');
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'COORDENADORA', estado_acesso: 'INATIVO' });
    t.r.executarAcao(adm, 'quero_pagamentos', g2.id, 'estornar');
    assert.equal(t.store.obter('quero_pagamentos', g2.id)?.status, 'ESTORNADO');
  } finally { t.fechar(); }
});
