// Links de gestão da empresa e pessoas da gestão (LinkGestaoEmpresaCampo / PessoaGestao): regras puras e travas do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { diagnosticarLinkGestao, hashTokenGestao, normalizarEmailsLink, novoTokenGestao } from '../src/modulos/campo/gestao-empresa.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const futuro = () => new Date(Date.now() + 86_400_000).toISOString();

test('regras puras: token, hash e e-mails autorizados', () => {
  const t = novoTokenGestao();
  assert.match(t, /^[a-f0-9]{64}$/);
  assert.notEqual(t, novoTokenGestao());
  assert.equal(hashTokenGestao('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.deepEqual(normalizarEmailsLink('["A@x.ao"," a@x.ao","b@x.ao"]').emails, ['a@x.ao', 'b@x.ao']);
  assert.ok(normalizarEmailsLink('[]').erro);
  assert.ok(normalizarEmailsLink('["lixo"]').erro);
  assert.ok(normalizarEmailsLink('não é json').erro);
  assert.ok(normalizarEmailsLink(JSON.stringify(Array.from({ length: 21 }, (_, i) => `p${i}@x.ao`))).erro);
});

test('regras puras: diagnóstico do link pela ordem do Base44, sempre 403', () => {
  const agora = Date.now();
  const tok = 'a'.repeat(64);
  const bom = { ativo: true, revogado_em: null, expira_em: new Date(agora + 1000).toISOString(), emails: ['a@x.ao'] };
  const d = (p: Partial<Parameters<typeof diagnosticarLinkGestao>[0]>) => diagnosticarLinkGestao({ token: tok, links: [bom], empresaAtiva: true, agora, ...p });
  assert.deepEqual(d({}), { ok: true });
  const motivo = (r: ReturnType<typeof d>) => (r.ok ? null : r.motivo);
  assert.equal(motivo(d({ token: 'curto' })), 'token_invalido');
  assert.equal(motivo(d({ links: [] })), 'token_desconhecido');
  assert.equal(motivo(d({ links: [bom, bom] })), 'token_comprometido');
  assert.equal(motivo(d({ links: [{ ...bom, ativo: false }] })), 'token_revogado');
  assert.equal(motivo(d({ links: [{ ...bom, revogado_em: 'x' }] })), 'token_revogado');
  assert.equal(motivo(d({ links: [{ ...bom, expira_em: new Date(agora - 1).toISOString() }] })), 'token_expirado');
  assert.equal(motivo(d({ links: [{ ...bom, expira_em: null }] })), 'token_expirado');
  assert.equal(motivo(d({ empresaAtiva: false })), 'empresa_indisponivel');
  assert.equal(motivo(d({ emailSessao: 'outro@x.ao' })), 'email_nao_autorizado');
  assert.deepEqual(d({ emailSessao: ' A@x.ao ' }), { ok: true });
  assert.deepEqual(d({ emailSessao: 'outro@x.ao', ehAdmin: true }), { ok: true });
  assert.equal((d({ links: [] }) as { httpCode: number }).httpCode, 403);
});

test('trava: link de gestão só da gestão, só guarda o hash, token uma vez, revogar é definitivo', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'links_gestao_empresa', { emails_autorizados: '["a@x.ao"]', expira_em: futuro() })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'links_gestao_empresa', { emails_autorizados: '["a@x.ao"]', expira_em: '2020-01-01T00:00:00Z' })).detalhes?.erros?.expira_em);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'links_gestao_empresa', { emails_autorizados: '[]', expira_em: futuro() })).detalhes?.erros?.emails_autorizados);
    const l = t.registros.criar(t.gestor1, 'links_gestao_empresa', { emails_autorizados: '["A@x.ao","a@x.ao"]', expira_em: futuro(), token_hash: 'x'.repeat(64), acessos: 99 });
    assert.equal(l.emails_autorizados, '["a@x.ao"]'); assert.equal(l.acessos, 0); assert.equal(l.ativo, true);
    assert.match(String(l.token_hash), /^[a-f0-9]{64}$/); assert.notEqual(l.token_hash, 'x'.repeat(64));
    // o cliente não escolhe o hash
    assert.equal(t.registros.atualizar(t.gestor1, 'links_gestao_empresa', l.id, { token_hash: 'y'.repeat(64) }).token_hash, l.token_hash);
    const r = t.registros.executarAcao(t.gestor1, 'links_gestao_empresa', l.id, 'novo_token') as { token: string };
    assert.match(r.token, /^[a-f0-9]{64}$/);
    const depois = t.registros.obter(t.gestor1, 'links_gestao_empresa', l.id);
    assert.equal(depois.token_hash, hashTokenGestao(r.token)); assert.notEqual(depois.token_hash, l.token_hash);
    t.registros.executarAcao(t.gestor1, 'links_gestao_empresa', l.id, 'revogar');
    const rev = t.registros.obter(t.gestor1, 'links_gestao_empresa', l.id);
    assert.equal(rev.ativo, false); assert.ok(rev.revogado_em);
    assert.equal(t.registros.atualizar(t.gestor1, 'links_gestao_empresa', l.id, { ativo: true }).ativo, false);
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'links_gestao_empresa', l.id, 'novo_token')).status, 409);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'links_gestao_empresa', l.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pessoa da gestão só da gestão, e-mail único, função e estado das listas, não se arquiva', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'pessoas_gestao', { nome: 'Ana', email: 'ana@x.ao' })).status >= 400);
    const p = t.registros.criar(t.gestor1, 'pessoas_gestao', { nome: ' Ana ', email: ' ANA@x.ao ', funcao: 'SUPERVISOR' });
    assert.equal(p.email, 'ana@x.ao'); assert.equal(p.nome, 'Ana'); assert.equal(p.status, 'ATIVO');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pessoas_gestao', { nome: 'Outra', email: 'ana@x.ao' })).detalhes?.erros?.email);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pessoas_gestao', { nome: 'Sem', email: 'lixo' })).detalhes?.erros?.email);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pessoas_gestao', { nome: 'X', email: 'x@x.ao', funcao: 'PRESIDENTE' })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'pessoas_gestao', p.id, { status: 'INATIVO' }).status, 'INATIVO');
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pessoas_gestao', p.id)).status >= 400);
  } finally { t.fechar(); }
});
