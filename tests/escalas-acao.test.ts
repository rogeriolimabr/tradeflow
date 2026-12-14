// Escala das ações (EscalaAcao e gerarEscalaAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { codigoDoDia, datasDoPeriodo, gerarEscala } from '../src/modulos/campo/escalas.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(periodo: Record<string, string> = { data_inicio: '2026-12-07', data_fim: '2026-12-13' }) {
  const t = ambiente();
  const r = t.registros;
  const acao = r.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', ...periodo });
  const ana = r.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const bia = r.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
  const aloc = (pessoa: { id: string }, extra: Record<string, unknown> = {}) => r.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_tipo: 'PROMOTORA', pessoa_id: pessoa.id, ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  const gerar = () => r.executarAcao(t.gestor1, 'acoes_campo', String(acao.id), 'gerar_escala');
  return { ...t, r, acao, ana, bia, aloc, gerar };
}

test('regra pura: datas do período e dia da semana', () => {
  assert.deepEqual(datasDoPeriodo('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(datasDoPeriodo('2026-12-05', '2026-12-01'), []);
  assert.equal(datasDoPeriodo('2025-01-01', '2030-01-01').length, 400);
  assert.equal(codigoDoDia('2026-12-07'), 'SEG');
});

test('regra pura: folgas saem, existentes não se repetem, horário da ação vence', () => {
  const acao = { id: 'a1', data_inicio: '2026-12-07', data_fim: '2026-12-13', horario_inicio: '09:00' };
  const alocs = [{ acao_id: 'a1', pessoa_id: 'p1', pessoa_nome: 'Ana', pessoa_tipo: 'PROMOTORA', status: 'ATIVA', ponto_principal: 'Loja 1', horario_fim: '17:00' }];
  const r = gerarEscala(acao, alocs, [{ pessoa_id: 'p1', data: '2026-12-07' }], ['DOM']);
  if ('erro' in r) throw new Error(r.erro);
  assert.equal(r.diasFolga, 1);
  assert.equal(r.novas.length, 5);
  assert.equal(r.novas[0]?.horario_inicio, '09:00');
  assert.equal(r.novas[0]?.horario_fim, '17:00');
  assert.equal(r.novas[0]?.turno, 'integral');
});

test('trava: a ação precisa de início e fim; sem promotora ativa com ponto principal não gera', () => {
  const t = cenario({});
  try {
    assert.equal(erroDe(() => t.gerar()).status, 400);
  } finally { t.fechar(); }
  const u = cenario();
  try {
    u.aloc(u.ana); // sem ponto principal
    assert.equal(erroDe(() => u.gerar()).status, 400);
  } finally { u.fechar(); }
});

test('trava: gerar cria um dia por promotora e é idempotente; o nome vem do colaborador', () => {
  const t = cenario();
  try {
    t.aloc(t.ana, { ponto_principal: 'Loja 1' });
    t.aloc(t.bia, { ponto_principal: 'Loja 2', status: 'RESERVA' });
    const r1 = t.gerar() as { criados: number };
    assert.equal(r1.criados, 7);
    const r2 = t.gerar() as { criados: number; idempotente: boolean };
    assert.equal(r2.criados, 0);
    assert.equal(r2.idempotente, true);
    const todas = t.store.todos('escalas_acao');
    assert.equal(todas.length, 7);
    assert.ok(todas.every((e) => e.pessoa_nome === 'Ana' && e.status === 'PLANEADA' && e.ponto === 'Loja 1'));
  } finally { t.fechar(); }
});

test('trava: só a gestão gera a escala e grava escalas', () => {
  const t = cenario();
  try {
    t.aloc(t.ana, { ponto_principal: 'Loja 1' });
    assert.ok(erroDe(() => t.r.executarAcao(t.promotor1, 'acoes_campo', String(t.acao.id), 'gerar_escala')).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'escalas_acao', { acao_id: t.acao.id, pessoa_id: t.ana.id, data: '2026-12-08' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: uma escala por pessoa e dia; pessoa, ação e data não mudam', () => {
  const t = cenario();
  try {
    const e = t.r.criar(t.gestor1, 'escalas_acao', { acao_id: t.acao.id, pessoa_id: t.ana.id, data: '2026-12-08', pessoa_nome: 'Outra' });
    assert.equal(e.pessoa_nome, 'Ana');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'escalas_acao', { acao_id: t.acao.id, pessoa_id: t.ana.id, data: '2026-12-08' })).detalhes.erros.data, 'Esta pessoa já tem escala neste dia da ação.');
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'escalas_acao', String(e.id), { pessoa_id: t.bia.id })).detalhes.erros.pessoa_id);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'escalas_acao', String(e.id), { data: '2026-12-09' })).detalhes.erros.data);
  } finally { t.fechar(); }
});

test('trava: substituir exige outro substituto ativo e motivo', () => {
  const t = cenario();
  try {
    const e = t.r.criar(t.gestor1, 'escalas_acao', { acao_id: t.acao.id, pessoa_id: t.ana.id, data: '2026-12-08' });
    const sub = (d: Record<string, unknown>) => t.r.atualizar(t.gestor1, 'escalas_acao', String(e.id), { status: 'SUBSTITUIDA', ...d }); // tipo-unknown: dados de teste de qualquer tipo
    assert.ok(erroDe(() => sub({})).detalhes.erros.substituto_id);
    assert.ok(erroDe(() => sub({ substituto_id: t.ana.id, motivo_substituicao: 'x' })).detalhes.erros.substituto_id);
    assert.ok(erroDe(() => sub({ substituto_id: t.bia.id })).detalhes.erros.motivo_substituicao);
    const ok = sub({ substituto_id: t.bia.id, motivo_substituicao: 'Doente', substituto_nome: 'Fake' });
    assert.equal(ok.substituto_nome, 'Bia');
  } finally { t.fechar(); }
});

test('trava: as folgas da empresa saem da escala; um registo por dia; só a gestão grava', () => {
  const t = cenario(); // 2026-12-07 (SEG) a 2026-12-13 (DOM)
  try {
    t.aloc(t.ana, { ponto_principal: 'Loja 1' });
    const dom = t.r.criar(t.gestor1, 'folgas_empresa', { dia: 'DOM' });
    t.r.criar(t.gestor1, 'folgas_empresa', { dia: 'SAB', ativo: false }); // inativa: não conta
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'folgas_empresa', { dia: 'DOM' })).detalhes.erros.dia, 'Este dia já está nas folgas; edite essa.');
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'folgas_empresa', String(dom.id), { dia: 'SEG' })).detalhes.erros.dia);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'folgas_empresa', { dia: 'SEX' })).status >= 400);
    const r = t.gerar() as { criados: number; dias_folga: number; dias_trabalho: number };
    assert.equal(r.dias_folga, 1);
    assert.equal(r.criados, 6);
    assert.ok(t.store.todos('escalas_acao').every((e) => e.data !== '2026-12-13'));
  } finally { t.fechar(); }
});
