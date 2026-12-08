// Suporte e dificuldades (réplica de SupportTicket/DificuldadeUsuario do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id };
  const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
  return { ...t, r: t.registros, promotor2, cliente };
}

test('trava: pedido nasce aberto, urgência média, com quem pediu vindo da sessão', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'Não carrega', urgencia: 'CRITICA', status: 'resolvido', usuario_id: 'outro', observacao_interna: 'x' });
    assert.equal(p.status, 'aberto'); assert.equal(p.urgencia, 'MEDIA');
    assert.equal(p.usuario_id, 'u-p1'); assert.equal(p.usuario_nome, 'Promotor 1');
    assert.equal(p.observacao_interna, null);
  } finally { t.fechar(); }
});

test('trava: a mensagem é obrigatória', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'pedidos_suporte', {})).detalhes.erros.mensagem);
  } finally { t.fechar(); }
});

test('trava: cada utilizador só vê os seus pedidos; a equipa vê todos', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'A' });
    t.r.criar(t.promotor2, 'pedidos_suporte', { mensagem: 'B' });
    t.r.criar(t.cliente, 'pedidos_suporte', { mensagem: 'C' });
    assert.equal(t.r.listar(t.promotor1, 'pedidos_suporte', {}).itens.length, 1);
    assert.equal(t.r.listar(t.cliente, 'pedidos_suporte', {}).itens.length, 1);
    assert.equal(t.r.listar(t.gestor1, 'pedidos_suporte', {}).itens.length, 3);
  } finally { t.fechar(); }
});

test('trava: o solicitante não edita o pedido (estado, urgência, resolução)', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'A' });
    for (const campo of ['status', 'urgencia', 'acao_recomendada']) {
      const v = campo === 'status' ? 'resolvido' : campo === 'urgencia' ? 'ALTA' : 'faz isto';
      assert.equal(erroDe(() => t.r.atualizar(t.promotor1, 'pedidos_suporte', p.id, { [campo]: v })).status, 403, campo);
    }
  } finally { t.fechar(); }
});

test('trava: resolver carimba quem, quando e as horas; reabrir limpa', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'A' });
    const r = t.r.atualizar(t.gestor1, 'pedidos_suporte', p.id, { status: 'resolvido', resolvido_por: 'falso', tempo_resolucao_horas: 99, urgencia: 'ALTA', acao_recomendada: 'Reiniciar' });
    assert.equal(r.resolvido_por, 'Gestor 1'); assert.ok(r.resolvido_em); assert.equal(r.tempo_resolucao_horas, 0);
    assert.equal(r.urgencia, 'ALTA');
    const aberto = t.r.atualizar(t.gestor1, 'pedidos_suporte', p.id, { status: 'em_analise' });
    assert.equal(aberto.resolvido_em, null); assert.equal(aberto.resolvido_por, null);
  } finally { t.fechar(); }
});

test('trava: quem pediu não muda depois', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'A' });
    assert.equal(t.r.atualizar(t.gestor1, 'pedidos_suporte', p.id, { usuario_id: 'u-p2' }).usuario_id, 'u-p1');
  } finally { t.fechar(); }
});

test('trava: pedido de outra empresa fica invisível', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'pedidos_suporte', { mensagem: 'A' });
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.equal(t.r.listar(gestor2, 'pedidos_suporte', {}).itens.length, 0);
  } finally { t.fechar(); }
});

test('dificuldade: nasce pendente, título obrigatório, quem reportou vem da sessão, só a equipa analisa', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'dificuldades_usuario', {})).detalhes.erros.titulo);
    const d = t.r.criar(t.promotor1, 'dificuldades_usuario', { titulo: 'Foto não sobe', modulo: 'CHECK_DIARIO', status: 'RESOLVIDO', prioridade: 'CRITICA', user_id: 'x', analise_ia: 'y' });
    assert.equal(d.status, 'PENDENTE'); assert.equal(d.prioridade, 'MEDIA'); assert.equal(d.user_id, 'u-p1'); assert.equal(d.analise_ia, null);
    assert.equal(erroDe(() => t.r.atualizar(t.promotor1, 'dificuldades_usuario', d.id, { status: 'RESOLVIDO' })).status, 403);
    assert.equal(erroDe(() => t.r.atualizar(t.promotor1, 'dificuldades_usuario', d.id, { solucao_sugerida: 'z' })).status, 403);
  } finally { t.fechar(); }
});

test('dificuldade: resolvido carimba a hora e outro estado limpa-a; cada um vê só as suas', () => {
  const t = cenario();
  try {
    const d = t.r.criar(t.promotor1, 'dificuldades_usuario', { titulo: 'A' });
    t.r.criar(t.promotor2, 'dificuldades_usuario', { titulo: 'B' });
    const r = t.r.atualizar(t.gestor1, 'dificuldades_usuario', d.id, { status: 'RESOLVIDO', resolvido_em: '2020-01-01T00:00:00Z' });
    assert.ok(r.resolvido_em && !String(r.resolvido_em).startsWith('2020'));
    assert.equal(t.r.atualizar(t.gestor1, 'dificuldades_usuario', d.id, { status: 'EM_ANALISE' }).resolvido_em, null);
    assert.equal(t.r.listar(t.promotor1, 'dificuldades_usuario', {}).itens.length, 1);
    assert.equal(t.r.listar(t.gestor1, 'dificuldades_usuario', {}).itens.length, 2);
  } finally { t.fechar(); }
});
