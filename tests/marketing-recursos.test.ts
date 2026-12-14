// T59b — recursos crm_influencers, crm_campanhas, crm_publicacoes (réplica de marketingOlive): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: só a administração gere marketing (o gestor não cria nem lê)', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_influencers', { nome: 'X', empresa_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_campanhas', { nome: 'X', empresa_id: t.emp1.id })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: nome obrigatório e Kz inteiros (fee e orçamento não aceitam decimais nem negativos)', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_influencers', { nome: ' ', empresa_id: t.emp1.id })).detalhes?.erros.nome);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', fee_acordado: 10.5, empresa_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'C', orcamento_previsto: -1, empresa_id: t.emp1.id })).status >= 400);
    const i = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', fee_acordado: 5000, empresa_id: t.emp1.id });
    assert.equal(i.fee_acordado, 5000);
  } finally { t.fechar(); }
});

test('trava: campanha nasce com executado 0 e o cliente não o muda', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'Verão', orcamento_previsto: 100000, orcamento_executado: 99, empresa_id: t.emp1.id });
    assert.equal(c.orcamento_executado, 0);
    t.registros.atualizar(t.admin, 'crm_campanhas', c.id, { orcamento_executado: 500, nome: 'Verão 2' });
    const d = t.store.obter('crm_campanhas', c.id);
    assert.equal(d?.nome, 'Verão 2'); assert.equal(d?.orcamento_executado, 0);
  } finally { t.fechar(); }
});

test('trava: influenciadores da campanha têm de existir e ser do mesmo ambiente e conta', () => {
  const t = ambiente();
  try {
    const contaA = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'A', empresa_id: t.emp1.id });
    const contaB = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'B', empresa_id: t.emp1.id });
    const contaT = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'T', is_teste: true, empresa_id: t.emp1.id });
    const infA = t.registros.criar(t.admin, 'crm_influencers', { nome: 'IA', conta_contratante_id: contaA.id, empresa_id: t.emp1.id });
    const infB = t.registros.criar(t.admin, 'crm_influencers', { nome: 'IB', conta_contratante_id: contaB.id, empresa_id: t.emp1.id });
    const infT = t.registros.criar(t.admin, 'crm_influencers', { nome: 'IT', is_teste: true, conta_contratante_id: contaT.id, empresa_id: t.emp1.id });
    const base = { empresa_id: t.emp1.id, conta_contratante_id: contaA.id };
    assert.ok(t.registros.criar(t.admin, 'crm_campanhas', { nome: 'ok', influencer_ids: String(infA.id), ...base }).id);
    assert.equal(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'x', influencer_ids: String(infB.id), ...base })).status, 403);
    assert.equal(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'x', influencer_ids: String(infT.id), ...base })).status, 400);
    assert.equal(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'x', influencer_ids: 'inexistente', ...base })).status, 422);
  } finally { t.fechar(); }
});

test('trava: em teste a conta tem de ser de teste; em real não pode ser de teste', () => {
  const t = ambiente();
  try {
    const real = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'R', empresa_id: t.emp1.id });
    const teste = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'T', is_teste: true, empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'a', is_teste: true, conta_contratante_id: real.id, empresa_id: t.emp1.id })).detalhes?.erros.conta_contratante_id);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_campanhas', { nome: 'b', conta_contratante_id: teste.id, empresa_id: t.emp1.id })).detalhes?.erros.conta_contratante_id);
    assert.ok(t.registros.criar(t.admin, 'crm_campanhas', { nome: 'c', is_teste: true, conta_contratante_id: teste.id, empresa_id: t.emp1.id }).id);
  } finally { t.fechar(); }
});

test('trava: o ambiente e a conta da campanha não mudam depois de criada', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'c', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_campanhas', c.id, { is_teste: true })).detalhes?.erros.is_teste);
  } finally { t.fechar(); }
});

test('trava: publicação herda ambiente e conta da campanha, nasce não aprovada e só a ação aprova', () => {
  const t = ambiente();
  try {
    const conta = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'T', is_teste: true, empresa_id: t.emp1.id });
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'c', is_teste: true, conta_contratante_id: conta.id, empresa_id: t.emp1.id });
    const p = t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: c.id, aprovada: true, is_teste: false, empresa_id: t.emp1.id });
    const g = t.store.obter('crm_publicacoes', p.id);
    assert.equal(g?.aprovada, false); assert.equal(g?.is_teste, true); assert.equal(g?.conta_contratante_id, conta.id); assert.equal(g?.canal, 'INSTAGRAM_FEED');
    t.registros.atualizar(t.admin, 'crm_publicacoes', p.id, { aprovada: true });
    assert.equal(t.store.obter('crm_publicacoes', p.id)?.aprovada, false);
    t.registros.executarAcao(t.admin, 'crm_publicacoes', p.id, 'aprovar');
    assert.equal(t.store.obter('crm_publicacoes', p.id)?.aprovada, true);
    assert.ok(erroDe(() => t.registros.executarAcao(t.admin, 'crm_publicacoes', p.id, 'aprovar')).status >= 400);
  } finally { t.fechar(); }
});

test('trava: publicação exige campanha existente; influencer de outro ambiente ou conta é recusado; campanha não muda', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_publicacoes', { empresa_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: 'nao-existe', empresa_id: t.emp1.id })).status >= 400);
    const conta = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'A', empresa_id: t.emp1.id });
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'c', conta_contratante_id: conta.id, empresa_id: t.emp1.id });
    const c2 = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'c2', empresa_id: t.emp1.id });
    const inf = t.registros.criar(t.admin, 'crm_influencers', { nome: 'sem conta', empresa_id: t.emp1.id });
    assert.equal(erroDe(() => t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: c.id, influencer_id: inf.id, empresa_id: t.emp1.id })).status, 403);
    const p = t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: c.id, empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_publicacoes', p.id, { campanha_id: c2.id })).detalhes?.erros.campanha_id);
  } finally { t.fechar(); }
});

test('edição com versão (T59c): alteração com versão antiga é recusada (409) e a campanha fica registada na auditoria', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'Verão', orcamento_previsto: 1000, empresa_id: t.emp1.id });
    const v1 = Number(c.versao);
    t.registros.atualizar(t.admin, 'crm_campanhas', c.id, { nome: 'Verão 2', versao: v1 });
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, 'crm_campanhas', c.id, { nome: 'Verão 3', versao: v1 })).status, 409);
    assert.equal(t.store.obter('crm_campanhas', c.id)?.nome, 'Verão 2');
    const lista = t.auditoria.listar(t.admin, { recurso: 'crm_campanhas', registro_id: c.id, por_pagina: '50' }).itens;
    assert.ok(lista.some((e) => e.acao === 'criar'));
    assert.ok(lista.some((e) => e.alteracoes && typeof e.alteracoes === 'object' && 'nome' in e.alteracoes));
  } finally { t.fechar(); }
});
