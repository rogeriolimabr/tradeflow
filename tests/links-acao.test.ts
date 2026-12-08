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
