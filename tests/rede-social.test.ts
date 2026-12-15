// T32a — recurso posts_rede_social (réplica de PostRedeSocial): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
const post = (t: Amb, quem: Amb['gestor1'], extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'posts_rede_social', { texto: 'Olá equipa', empresa_id: t.emp1.id, ...extra });
const promotor2 = (t: Amb) => ({ id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id });

test('trava: autor, função e curtidas vêm do servidor; nasce no feed', () => {
  const t = ambiente();
  try {
    const p = post(t, t.promotor1, { autor_id: 'x', autor_nome: 'Falso', curtidas: 99, moderacao_status: 'REJEITADO' });
    assert.equal(p.autor_id, 'u-p1'); assert.equal(p.autor_nome, 'Promotor 1'); assert.equal(p.autor_role, 'promotor');
    assert.equal(p.curtidas, 0); assert.equal(p.moderacao_status, 'APROVADO');
  } finally { t.fechar(); }
});

test('trava: texto obrigatório; tipos automáticos só a gestão cria', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => post(t, t.promotor1, { texto: ' ' })).detalhes?.erros.texto);
    assert.ok(erroDe(() => post(t, t.promotor1, { tipo: 'CONQUISTA' })).detalhes?.erros.tipo);
    assert.equal(post(t, t.gestor1, { tipo: 'CONQUISTA' }).tipo, 'CONQUISTA');
  } finally { t.fechar(); }
});

test('trava: só o autor edita o seu post, e não muda o autor nem as curtidas', () => {
  const t = ambiente();
  try {
    const p = post(t, t.promotor1);
    assert.equal(erroDe(() => t.registros.atualizar(promotor2(t), 'posts_rede_social', String(p.id), { texto: 'x' })).status, 403);
    const e = t.registros.atualizar(t.promotor1, 'posts_rede_social', String(p.id), { texto: 'Novo', autor_id: 'u-g1', curtidas: 50 });
    assert.equal(e.texto, 'Novo'); assert.equal(e.autor_id, 'u-p1'); assert.equal(e.curtidas, 0);
  } finally { t.fechar(); }
});

test('trava: só a gestão remove do feed, com motivo; o servidor carimba quem e quando', () => {
  const t = ambiente();
  try {
    const p = post(t, t.promotor1);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'posts_rede_social', String(p.id), { moderacao_status: 'REJEITADO', moderacao_motivo: 'x' })).status, 403);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p.id), { moderacao_status: 'REJEITADO' })).detalhes?.erros.moderacao_motivo);
    const r = t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p.id), { moderacao_status: 'REJEITADO', moderacao_motivo: 'Fora de tema', moderado_por: 'Falso' });
    assert.equal(r.moderado_por, 'Gestor 1'); assert.ok(r.moderado_em);
    const volta = t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p.id), { moderacao_status: 'APROVADO' });
    assert.equal(volta.moderado_por, null); assert.equal(volta.moderacao_motivo, null);
  } finally { t.fechar(); }
});

test('trava: post removido só o autor e a gestão veem', () => {
  const t = ambiente();
  try {
    const p = post(t, t.promotor1);
    post(t, t.promotor1, { texto: 'Visível' });
    t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p.id), { moderacao_status: 'REJEITADO', moderacao_motivo: 'x' });
    assert.equal(t.registros.listar(promotor2(t), 'posts_rede_social', {}).itens.length, 1);
    assert.equal(t.registros.listar(t.promotor1, 'posts_rede_social', {}).itens.length, 2);
    assert.equal(t.registros.listar(t.gestor1, 'posts_rede_social', {}).itens.length, 2);
  } finally { t.fechar(); }
});

test('trava: curtir alterna, uma por pessoa; post removido não se curte', () => {
  const t = ambiente();
  try {
    const p = post(t, t.gestor1);
    const id = String(p.id);
    const acao = (quem: Amb['gestor1']) => t.registros.executarAcao(quem, 'posts_rede_social', id, 'curtir');
    acao(t.promotor1); acao(promotor2(t));
    assert.equal(t.registros.obter(t.gestor1, 'posts_rede_social', id).curtidas, 2);
    acao(t.promotor1);
    assert.equal(t.registros.obter(t.gestor1, 'posts_rede_social', id).curtidas, 1);
    t.registros.atualizar(t.gestor1, 'posts_rede_social', id, { moderacao_status: 'REJEITADO', moderacao_motivo: 'x' });
    assert.equal(erroDe(() => acao(promotor2(t))).status >= 400, true);
  } finally { t.fechar(); }
});

const story = (t: Amb, quem: Amb['gestor1'], extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'stories_rede_social', { midia_url: 'mp/s.jpg', empresa_id: t.emp1.id, ...extra });

test('trava: story com mídia obrigatória, autor e expiração de 24 h do servidor', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => story(t, t.promotor1, { midia_url: '' })).detalhes?.erros.midia_url);
    const s = story(t, t.promotor1, { autor_id: 'x', expira_em: '2000-01-01T00:00:00Z' });
    assert.equal(s.autor_id, 'u-p1');
    const h = (Date.parse(String(s.expira_em)) - Date.now()) / 3_600_000;
    assert.ok(h > 23.9 && h <= 24);
  } finally { t.fechar(); }
});

test('trava: só o autor ou a gestão alteram o story; o prazo não se muda', () => {
  const t = ambiente();
  try {
    const s = story(t, t.promotor1);
    assert.equal(erroDe(() => t.registros.atualizar(promotor2(t), 'stories_rede_social', String(s.id), { legenda: 'x' })).status, 403);
    const e = t.registros.atualizar(t.promotor1, 'stories_rede_social', String(s.id), { legenda: 'ok', expira_em: '2999-01-01T00:00:00Z' });
    assert.equal(e.legenda, 'ok'); assert.equal(e.expira_em, s.expira_em);
  } finally { t.fechar(); }
});

test('trava: visualizar conta cada pessoa uma vez e não conta o autor', () => {
  const t = ambiente();
  try {
    const s = story(t, t.promotor1); const id = String(s.id);
    const ver = (q: Amb['gestor1']) => t.registros.executarAcao(q, 'stories_rede_social', id, 'visualizar');
    ver(t.promotor1); ver(promotor2(t)); ver(promotor2(t)); ver(t.gestor1);
    assert.equal(JSON.parse(String(t.registros.obter(t.gestor1, 'stories_rede_social', id).visualizacoes)).length, 2);
  } finally { t.fechar(); }
});

test('trava: comentário só em post existente da empresa e no feed; imutável; autor do servidor', () => {
  const t = ambiente();
  try {
    const p = post(t, t.gestor1);
    const com = (extra: Record<string, unknown>) => t.registros.criar(t.promotor1, 'comentarios_rede_social', { empresa_id: t.emp1.id, post_id: p.id, texto: 'Boa!', ...extra }); // tipo-unknown: valores de campo variados
    const c = com({ autor_id: 'x' });
    assert.equal(c.autor_id, 'u-p1');
    assert.ok(erroDe(() => com({ texto: ' ' })).detalhes?.erros.texto);
    assert.equal(erroDe(() => com({ post_id: 'nao-existe' })).status >= 400, true);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'comentarios_rede_social', String(c.id), { texto: 'x' })).status >= 400, true);
    t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p.id), { moderacao_status: 'REJEITADO', moderacao_motivo: 'x' });
    assert.equal(erroDe(() => com({})).status, 409);
  } finally { t.fechar(); }
});

test('trava (#271): comentários seguem o escopo do post (AMIGOS e removido do feed); não se comenta o que não se vê', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.promotor1, 'posts_rede_social', { empresa_id: t.emp1.id, texto: 'só amigos', visibilidade: 'AMIGOS' });
    const c = t.registros.criar(t.promotor1, 'comentarios_rede_social', { empresa_id: t.emp1.id, post_id: p.id, texto: 'meu' });
    const outro = promotor2(t);
    const ids = (q: Amb['gestor1']) => t.registros.listar(q, 'comentarios_rede_social', {}).itens.map((r) => String(r.id));
    assert.equal(ids(outro).includes(String(c.id)), false);
    assert.equal(ids(t.promotor1).includes(String(c.id)), true);
    assert.equal(ids(t.gestor1).includes(String(c.id)), true);
    assert.equal(erroDe(() => t.registros.criar(outro, 'comentarios_rede_social', { empresa_id: t.emp1.id, post_id: p.id, texto: 'intruso' })).status, 403);
    const p2 = post(t, t.promotor1);
    const c2 = t.registros.criar(t.promotor1, 'comentarios_rede_social', { empresa_id: t.emp1.id, post_id: p2.id, texto: 'a' });
    assert.equal(ids(outro).includes(String(c2.id)), true);
    t.registros.atualizar(t.gestor1, 'posts_rede_social', String(p2.id), { moderacao_status: 'REJEITADO', moderacao_motivo: 'x' });
    assert.equal(ids(outro).includes(String(c2.id)), false);
  } finally { t.fechar(); }
});

test('T32g: post AMIGOS vê-se só com amizade ACEITE com o autor (pendente e desfeita não valem); comentários seguem', () => {
  const t = ambiente();
  try {
    const u = t.registros.criar(t.admin, 'usuarios', { nome: 'Amiga', email: 'amiga@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const amiga = { id: String(u.id), nome: 'Amiga', papel: 'promotor', ativo: true, empresa_id: t.emp1.id };
    const p = t.registros.criar(t.promotor1, 'posts_rede_social', { empresa_id: t.emp1.id, texto: 'só amigos', visibilidade: 'AMIGOS' });
    const c = t.registros.criar(t.promotor1, 'comentarios_rede_social', { empresa_id: t.emp1.id, post_id: p.id, texto: 'meu' });
    const vePost = () => t.registros.listar(amiga, 'posts_rede_social', {}).itens.some((r) => r.id === p.id);
    const veCom = () => t.registros.listar(amiga, 'comentarios_rede_social', {}).itens.some((r) => r.id === c.id);
    assert.equal(vePost(), false);
    const a = t.registros.criar(t.promotor1, 'amizades_rede_social', { destinatario_id: amiga.id, empresa_id: t.emp1.id });
    assert.equal(vePost(), false); // pendente
    t.registros.executarAcao(amiga, 'amizades_rede_social', String(a.id), 'aceitar');
    assert.equal(vePost(), true);
    assert.equal(veCom(), true);
    t.registros.executarAcao(amiga, 'amizades_rede_social', String(a.id), 'desfazer');
    assert.equal(vePost(), false);
    assert.equal(veCom(), false);
  } finally { t.fechar(); }
});
