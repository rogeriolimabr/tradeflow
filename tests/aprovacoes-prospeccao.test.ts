// T62b — recurso crm_aprovacoes_prospeccao (réplica de AprovacaoProspeccao/aprovarProspeccaoOlive): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;

function prospeto(t: Amb, nome = 'Salão Bela', extra: Record<string, string> = {}) {
  return t.registros.criar(t.admin, 'crm_clientes', { nome, telefone: '923000111', status: 'PROSPECT', empresa_id: t.emp1.id, ...extra });
}

test('trava: nasce PENDENTE; estado, quem cadastrou, mês e data são do servidor e o cliente não os envia', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = t.registros.criar(t.promotor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id, status: 'APROVADO', aprovado_por_nome: 'x', mes: '1999-01', cadastrado_por_nome: 'outro' });
    assert.equal(a.status, 'PENDENTE'); assert.equal(a.aprovado_por_nome ?? null, null); assert.equal(a.aprovado_em ?? null, null);
    assert.equal(a.cadastrado_por_user_id, 'u-p1'); assert.equal(a.cadastrado_por_nome, 'Promotor 1');
    assert.match(String(a.mes), /^\d{4}-\d{2}$/); assert.notEqual(a.mes, '1999-01');
    assert.equal(a.cliente_nome, 'Salão Bela');
  } finally { t.fechar(); }
});

test('trava: o prospeto tem de existir, request_id é obrigatório e o reenvio não duplica', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: 'nao-existe', request_id: 'r', empresa_id: t.emp1.id })).status >= 400);
    const c = prospeto(t);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, empresa_id: t.emp1.id })).detalhes?.erros.request_id);
    t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: um prospeto só tem um cadastro por decidir', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r2', empresa_id: t.emp1.id })).status, 409);
  } finally { t.fechar(); }
});

test('trava: aprovar ativa o cliente e carimba decisor e hora; só a supervisão decide', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = t.registros.criar(t.promotor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.executarAcao(t.promotor1, 'crm_aprovacoes_prospeccao', a.id, 'aprovar')).status >= 400);
    assert.equal(t.store.obter('crm_clientes', c.id)?.status, 'PROSPECT');
    t.registros.executarAcao(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, 'aprovar');
    const d = t.store.obter('crm_aprovacoes_prospeccao', a.id);
    assert.equal(d?.status, 'APROVADO'); assert.equal(d?.aprovado_por_user_id, 'u-g1'); assert.equal(d?.aprovado_por_nome, 'Gestor 1'); assert.ok(d?.aprovado_em);
    assert.equal(t.store.obter('crm_clientes', c.id)?.status, 'ATIVO');
  } finally { t.fechar(); }
});

test('trava: rejeitar inativa o cliente e guarda o motivo (máx. 500)', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    t.registros.atualizar(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, { motivo_rejeicao: 'Dados incompletos' });
    t.registros.executarAcao(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, 'rejeitar');
    const d = t.store.obter('crm_aprovacoes_prospeccao', a.id);
    assert.equal(d?.status, 'REJEITADO'); assert.equal(d?.motivo_rejeicao, 'Dados incompletos'); assert.equal(d?.aprovado_por_user_id, 'u-g1');
    assert.equal(t.store.obter('crm_clientes', c.id)?.status, 'INATIVO');
    const maximo = prospeto(t, 'Outro', { telefone: '923000222' });
    const b = t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: maximo.id, request_id: 'r2', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_aprovacoes_prospeccao', b.id, { motivo_rejeicao: 'x'.repeat(501) })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: decisão única — já decidido não se decide de novo nem se edita', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    t.registros.executarAcao(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, 'aprovar');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, 'rejeitar')).status >= 400);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, 'aprovar')).status >= 400);
    assert.equal(t.store.obter('crm_aprovacoes_prospeccao', a.id)?.status, 'APROVADO');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_aprovacoes_prospeccao', a.id, { status: 'PENDENTE' })).status >= 400);
    assert.equal(t.store.obter('crm_clientes', c.id)?.status, 'ATIVO');
  } finally { t.fechar(); }
});

test('trava: isolamento por empresa — o gestor de outra empresa não decide', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id });
    const outro = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.executarAcao(outro, 'crm_aprovacoes_prospeccao', a.id, 'aprovar')).status >= 400);
    assert.equal(t.store.obter('crm_aprovacoes_prospeccao', a.id)?.status, 'PENDENTE');
  } finally { t.fechar(); }
});

test('trava: dados_json tem de ser um objeto JSON válido; não se arquiva', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id, dados_json: '{nao json' })).detalhes?.erros.dados_json);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id, dados_json: '[1]' })).detalhes?.erros.dados_json);
    const a = t.registros.criar(t.gestor1, 'crm_aprovacoes_prospeccao', { cliente_id: c.id, request_id: 'r1', empresa_id: t.emp1.id, dados_json: '{"bairro":"Maianga"}' });
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'crm_aprovacoes_prospeccao', a.id)).status, 422);
  } finally { t.fechar(); }
});
