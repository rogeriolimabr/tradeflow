// Campanhas de gamificação (réplica de CampanhaGamificacao/ParticipacaoCampanha/VotoCampanha): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { escolherFinalistas, temCheckinNaSemana } from '../src/modulos/organizacao/recursos/campanhas.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const cenario = () => {
  const t = ambiente();
  t.store.db.exec('PRAGMA foreign_keys = OFF'); // checks de teste sem visita real
  const supervisor1 = { id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id };
  return { ...t, r: t.registros, supervisor1, promotor2 };
};
const camp = (t: ReturnType<typeof cenario>, extra = {}) => t.r.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'Dica de Ouro', tipo: 'VIDEO_DICA_OURO', cliente_id: t.emp1.id, data_inicio: '2026-12-01', data_fim: '2026-12-31', ...extra });
// Check diário da pessoa (a regra de voto só olha para quem criou e quando).
const checkin = (t: ReturnType<typeof cenario>, u: { id: string; empresa_id: string | null }, criado_em = new Date().toISOString()) =>
  t.store.inserir('checks_diarios', { empresa_id: u.empresa_id, criado_por: u.id, criado_em, atualizado_em: criado_em, arquivado: 0, versao: 1, visita_id: `v-${Math.random()}`, data: criado_em.slice(0, 10) });
const comCheckin = (t: ReturnType<typeof cenario>) => { for (const u of [t.promotor1, t.gestor1, t.supervisor1, t.promotor2]) checkin(t, u); };
const part = (t: ReturnType<typeof cenario>, c: { id: string }, n = 1) => t.r.criar(t.gestor1, 'participacoes_campanha', { campanha_id: c.id, colaborador_id: `u${n}`, colaborador_nome: `P${n}`, post_id: `post${n}` });

test('trava: campanha com fim >= início, tipo fixo, cliente do cadastro, só a gestão cria', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => camp(t, { data_fim: '2026-11-30' })).detalhes.erros.data_fim);
    const c = camp(t); assert.equal(c.cliente_nome, 'Empresa Um'); assert.equal(c.ativa, true);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'campanhas_gamificacao', c.id, { tipo: 'MAIS_ATIVO' })).detalhes.erros.tipo);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'campanhas_gamificacao', { nome: 'x', tipo: 'MAIS_ATIVO', cliente_id: t.emp1.id, data_inicio: '2026-12-01', data_fim: '2026-12-02' })).status, 403);
  } finally { t.fechar(); }
});

test('trava: candidatura só em campanha de vídeo ativa; nasce RECEBIDA com 0 votos', () => {
  const t = cenario();
  try {
    const m = camp(t, { tipo: 'MAIS_ATIVO' });
    assert.ok(erroDe(() => part(t, m)).detalhes.erros.campanha_id);
    const c = camp(t); const p = t.r.criar(t.gestor1, 'participacoes_campanha', { campanha_id: c.id, colaborador_id: 'u1', post_id: 'a', status: 'VENCEDOR', votos: 99 });
    assert.equal(p.status, 'RECEBIDA'); assert.equal(p.votos, 0);
    const off = camp(t, { ativa: false });
    assert.ok(erroDe(() => part(t, off)).detalhes.erros.campanha_id);
  } finally { t.fechar(); }
});

test('trava: transições de estado e desclassificar exige motivo', () => {
  const t = cenario();
  try {
    const p = part(t, camp(t));
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'participacoes_campanha', p.id, { status: 'VENCEDOR' })).detalhes.erros.status);
    t.r.atualizar(t.gestor1, 'participacoes_campanha', p.id, { status: 'FINALISTA' });
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'participacoes_campanha', p.id, { status: 'DESCLASSIFICADA' })).detalhes.erros.desclassificado_motivo);
    const d = t.r.atualizar(t.gestor1, 'participacoes_campanha', p.id, { status: 'DESCLASSIFICADA', desclassificado_motivo: 'Sem a tag' });
    assert.equal(d.status, 'DESCLASSIFICADA');
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'participacoes_campanha', p.id, { status: 'FINALISTA' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: um só vencedor por campanha, carimbado; prémio só do vencedor', () => {
  const t = cenario();
  try {
    const c = camp(t); const a = part(t, c, 1); const b = part(t, c, 2);
    for (const x of [a, b]) t.r.atualizar(t.gestor1, 'participacoes_campanha', x.id, { status: 'FINALISTA' });
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'participacoes_campanha', a.id, { premio_entregue: true })).detalhes.erros.premio_entregue);
    const va = t.r.atualizar(t.gestor1, 'participacoes_campanha', a.id, { status: 'VENCEDOR' });
    assert.ok(va.vencedor_confirmado_em); assert.equal(va.vencedor_confirmado_por, t.gestor1.nome);
    t.r.atualizar(t.gestor1, 'participacoes_campanha', b.id, { status: 'VENCEDOR' });
    assert.equal(t.r.obter(t.gestor1, 'participacoes_campanha', a.id).status, 'FINALISTA');
    assert.equal(t.r.atualizar(t.gestor1, 'participacoes_campanha', b.id, { premio_entregue: true }).premio_entregue, true);
  } finally { t.fechar(); }
});

test('trava: um voto por conta e campanha; votante e data do servidor; soma nos votos', () => {
  const t = cenario();
  comCheckin(t);
  try {
    const c = camp(t); const a = part(t, c, 1); const b = part(t, c, 2);
    const v = t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id, votante_id: 'falso' });
    assert.equal(v.votante_id, t.promotor1.id); assert.ok(v.data);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: b.id })).status >= 400);
    assert.equal(t.r.obter(t.gestor1, 'participacoes_campanha', a.id).votos, 1);
    t.r.criar(t.supervisor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id });
    assert.equal(t.r.obter(t.gestor1, 'participacoes_campanha', a.id).votos, 2);
    t.r.criar(t.promotor2, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id });
    assert.equal(t.r.obter(t.gestor1, 'participacoes_campanha', a.id).votos, 3);
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'votos_campanha', v.id, { participacao_id: b.id })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: não se vota em desclassificada, campanha inativa nem de outra empresa; promotor só vê o seu voto', () => {
  const t = cenario();
  comCheckin(t);
  try {
    const c = camp(t); const a = part(t, c, 1);
    t.r.atualizar(t.gestor1, 'participacoes_campanha', a.id, { status: 'DESCLASSIFICADA', desclassificado_motivo: 'x' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id })).detalhes.erros.participacao_id);
    const c2 = camp(t, { nome: 'Outra' }); const b = part(t, c2, 2);
    t.r.atualizar(t.gestor1, 'campanhas_gamificacao', c2.id, { ativa: false });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c2.id, participacao_id: b.id })).detalhes.erros.campanha_id);
    const c3 = camp(t, { nome: 'Terceira' }); const d = part(t, c3, 3);
    t.r.criar(t.gestor1, 'votos_campanha', { campanha_id: c3.id, participacao_id: d.id });
    assert.equal(t.r.listar(t.promotor1, 'votos_campanha', {}).itens.length, 0);
    assert.equal(t.r.listar(t.gestor1, 'votos_campanha', {}).itens.length, 1);
    // empresa alheia
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'x', tipo: 'MAIS_ATIVO', cliente_id: t.emp2.id, data_inicio: '2026-12-01', data_fim: '2026-12-02' })).status >= 400);
  } finally { t.fechar(); }
});

test('regra pura: finalistas = 3 mais votadas sem desclassificadas', () => {
  const ids = escolherFinalistas([{ id: 'a', votos: 1, status: 'RECEBIDA' }, { id: 'b', votos: 9, status: 'DESCLASSIFICADA' }, { id: 'c', votos: 5, status: 'RECEBIDA' }, { id: 'd', votos: 3, status: 'RECEBIDA' }, { id: 'e', votos: 2, status: 'RECEBIDA' }]);
  assert.deepEqual(ids, ['c', 'd', 'e']);
});

test('trava: votar exige check-in nos últimos 7 dias', () => {
  const t = cenario();
  try {
    const c = camp(t); const a = part(t, c, 1);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id })).detalhes.erros.campanha_id);
    checkin(t, t.promotor1, new Date(Date.now() - 9 * 24 * 3600 * 1000).toISOString());
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id })).detalhes.erros.campanha_id, 'check de há 9 dias não conta');
    checkin(t, t.promotor2); // check de outra pessoa não conta
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id })).detalhes.erros.campanha_id);
    checkin(t, t.promotor1);
    assert.equal(t.r.criar(t.promotor1, 'votos_campanha', { campanha_id: c.id, participacao_id: a.id }).votante_id, t.promotor1.id);
  } finally { t.fechar(); }
});

test('regra pura: check-in da semana', () => {
  const agora = new Date('2026-12-08T12:00:00Z');
  assert.equal(temCheckinNaSemana([{ criado_em: '2026-12-02T12:00:00Z' }], agora), true);
  assert.equal(temCheckinNaSemana([{ criado_em: '2026-11-30T12:00:00Z' }, {}], agora), false);
});

test('planearFinalistas: só vídeo; top 3 sem desclassificadas, o resto volta a RECEBIDA', async () => {
  const { planearFinalistas } = await import('../src/modulos/organizacao/recursos/campanhas.ts');
  const partes = [
    { id: 'a', votos: 5, status: 'RECEBIDA' }, { id: 'b', votos: 9, status: 'DESCLASSIFICADA' },
    { id: 'c', votos: 4, status: 'FINALISTA' }, { id: 'd', votos: 3, status: 'RECEBIDA' },
    { id: 'e', votos: 2, status: 'RECEBIDA' }, { id: 'f', votos: 1, status: 'FINALISTA' },
  ];
  assert.deepEqual(planearFinalistas('VIDEO_DICA_OURO', partes), { finalistas: ['a', 'c', 'd'], recebidas: ['e', 'f'] });
  assert.equal(planearFinalistas('MAIS_ATIVO', partes).erro, 'Finalistas só em campanhas de vídeo');
});
