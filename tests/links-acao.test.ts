// Links das ações (LinkAcao e gerirLinksAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: o token, o nome da ação e os contadores são do servidor; o token é único', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const a = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO', token: 'meu', acessos: 99, acao_nome: 'X', ativo: false });
    assert.match(String(a.token), /^[a-f0-9]{64}$/);
    assert.equal(a.acao_nome, 'Natal Kero');
    assert.equal(a.acessos, 0);
    assert.equal(a.ativo, true);
    const b = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'INSCRICAO' });
    assert.notEqual(a.token, b.token);
  } finally { t.fechar(); }
});

test('trava: gerar revoga o link ativo do mesmo tipo na ação, não os de outro tipo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const campo1 = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    const cli = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CLIENTE' });
    const campo2 = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    const por = (id: string) => t.store.todos('links_acao').find((r) => r.id === id);
    assert.equal(por(String(campo1.id))?.ativo, false);
    assert.ok(por(String(campo1.id))?.revogado_em);
    assert.equal(por(String(cli.id))?.ativo, true);
    assert.equal(por(String(campo2.id))?.ativo, true);
  } finally { t.fechar(); }
});

test('trava: ação inexistente, tipo inválido, ação e tipo não mudam, ativo não se edita', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'links_acao', { acao_id: 'nao-existe', tipo: 'CAMPO' })).detalhes.erros.acao_id);
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'OUTRO' })).detalhes.erros.tipo);
    const l = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'links_acao', String(l.id), { tipo: 'CLIENTE' })).detalhes.erros.tipo);
    const rev = t.registros.atualizar(t.gestor1, 'links_acao', String(l.id), { ativo: false, token: 'x', revogado_em: '2000-01-01' });
    assert.equal(rev.ativo, false);
    assert.equal(rev.token, l.token);
    assert.notEqual(rev.revogado_em, '2000-01-01');
    assert.equal(t.registros.atualizar(t.gestor1, 'links_acao', String(l.id), { ativo: true }).ativo, false); // não se reativa
  } finally { t.fechar(); }
});

test('trava: revogar é definitivo e só a gestão gera ou revoga', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' })).status >= 400);
    const l = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    assert.ok(erroDe(() => t.registros.executarAcao(t.promotor1, 'links_acao', String(l.id), 'revogar')).status >= 400);
    t.registros.executarAcao(t.gestor1, 'links_acao', String(l.id), 'revogar');
    assert.equal(t.store.todos('links_acao').find((r) => r.id === l.id)?.ativo, false);
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'links_acao', String(l.id), 'revogar')).status, 409);
  } finally { t.fechar(); }
});

import { diagnosticarLink, resultadoDeMotivo, linkValido, substituirLinkRevogado, contadoresDoAcesso } from '../src/modulos/campo/links-acao.ts';

test('trava: diagnóstico do link separa o estado do link do estado da ação (401 vs 410)', () => {
  const ok = { ativo: true, acao_id: 'a1' };
  assert.deepEqual(diagnosticarLink(null, null, '2026-12-08'), { motivo: 'link_invalido', httpCode: 401, mensagem: 'Link inválido.' });
  assert.equal(diagnosticarLink({ ...ok, ativo: false }, { status: 'ativa' }, '2026-12-08').motivo, 'link_revogado');
  assert.equal(diagnosticarLink(ok, null, '2026-12-08').motivo, 'link_invalido');
  assert.equal(diagnosticarLink(ok, { status: 'cancelada' }, '2026-12-08').httpCode, 410);
  assert.equal(diagnosticarLink(ok, { status: 'concluida' }, '2026-12-08').motivo, 'acao_terminada');
  assert.equal(diagnosticarLink(ok, { status: 'ativa', data_fim: '2026-12-07' }, '2026-12-08').motivo, 'acao_terminada');
  assert.equal(diagnosticarLink(ok, { status: 'ativa', data_fim: '2026-12-08' }, '2026-12-08').motivo, null);
  assert.equal(diagnosticarLink(ok, { status: 'ativa' }, '2026-12-08').httpCode, 200);
});

test('trava: resultado do log por motivo, link válido, substituição de link revogado e contadores', () => {
  assert.equal(resultadoDeMotivo('link_revogado'), 'LINK_REVOGADO');
  assert.equal(resultadoDeMotivo('link_invalido'), 'ACESSO_INVALIDO');
  assert.equal(resultadoDeMotivo('acao_cancelada'), 'LINK_EXPIRADO');
  assert.equal(resultadoDeMotivo('acao_terminada'), 'LINK_EXPIRADO');
  assert.equal(linkValido({ ativo: true, acao_id: 'a' }, { status: 'ativa' }), true);
  assert.equal(linkValido({ ativo: true, acao_id: 'a' }, { status: 'cancelada' }), false);
  assert.equal(linkValido({ ativo: false, acao_id: 'a' }, { status: 'ativa' }), false);
  const velho = { ativo: false, acao_id: 'a' };
  const novo = { ativo: true, acao_id: 'a', id: 'n' };
  assert.equal(substituirLinkRevogado(velho, [{ ativo: true, acao_id: 'b', id: 'x' }, novo], { status: 'ativa' })?.id, 'n');
  assert.equal(substituirLinkRevogado(velho, [novo], { status: 'cancelada' }), null);
  assert.equal(substituirLinkRevogado({ ativo: true, acao_id: 'a' }, [novo], { status: 'ativa' }), null);
  assert.deepEqual(contadoresDoAcesso(null, 'x'.repeat(300), 't').ultimo_usuario_email.length, 240);
  assert.equal(contadoresDoAcesso(4, 'a@b', 't').acessos, 5);
});

test('trava: log de acessos — anónimo por omissão, tipo e resultado válidos, imutável, só a gestão', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'log_acessos_link', { tipo: 'OUTRO' })).detalhes.erros.tipo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'log_acessos_link', { tipo: 'CAMPO', resultado: 'X' })).status >= 400);
    const l = t.registros.criar(t.gestor1, 'log_acessos_link', { tipo: 'CAMPO' });
    assert.equal(l.identificador, 'anónimo');
    assert.equal(l.resultado, 'SESSAO_ABERTA');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'log_acessos_link', String(l.id), { resultado: 'ACESSO_INVALIDO' })).detalhes.erros.resultado);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'log_acessos_link', { tipo: 'CAMPO' })).status >= 400);
  } finally { t.fechar(); }
});

type Validar = (p: { token: string; tipo: string; identificador?: string; ip?: string }, hoje: string) => { httpCode: number; motivo: string | null; acao: { nome: string } | null };
// tipo-unknown: o ambiente de teste vem de JS sem tipos, o serviço do módulo é lido pelo nome
const validar = (t: object): Validar => (t as unknown as { campo: { validarLinkAcao: Validar } }).campo.validarLinkAcao;

test('validação pública: 200 abre e conta, 401/410 recusam, tipo errado é inválido, tudo fica no log', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', status: 'ativa' });
    const campo = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    const token = String(campo.token);
    const ok = validar(t)({ token, tipo: 'CAMPO', identificador: 'ana@x.ao', ip: '1.2.3.4' }, '2026-12-08');
    assert.equal(ok.httpCode, 200);
    assert.equal(ok.acao?.nome, 'Natal Kero');
    const dep = t.store.todos('links_acao').find((r) => r.id === campo.id);
    assert.equal(dep?.acessos, 1);
    assert.equal(dep?.ultimo_usuario_email, 'ana@x.ao');
    assert.equal(validar(t)({ token, tipo: 'CLIENTE' }, '2026-12-08').httpCode, 401);
    assert.equal(validar(t)({ token: 'nada', tipo: 'CAMPO' }, '2026-12-08').httpCode, 401);
    const logs = t.store.todos('log_acessos_link');
    assert.deepEqual(logs.map((l) => l.resultado).sort(), ['ACESSO_INVALIDO', 'SESSAO_ABERTA']); // o token desconhecido não grava
    assert.equal(logs.find((l) => l.resultado === 'SESSAO_ABERTA')?.empresa_id, t.emp1.id);
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { status: 'concluida' });
    const fim = validar(t)({ token, tipo: 'CAMPO' }, '2026-12-08');
    assert.equal(fim.httpCode, 410);
    assert.equal(fim.acao, null);
    assert.equal(t.store.todos('links_acao').find((r) => r.id === campo.id)?.acessos, 1); // recusa não conta
    t.registros.atualizar(t.gestor1, 'links_acao', String(campo.id), { ativo: false });
    assert.equal(validar(t)({ token, tipo: 'CAMPO' }, '2026-12-08').motivo, 'link_revogado');
    assert.ok(t.store.todos('log_acessos_link').some((l) => l.resultado === 'LINK_REVOGADO'));
  } finally { t.fechar(); }
});
