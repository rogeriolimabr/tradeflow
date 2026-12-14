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
