// Selos de conquista (SeloConquistaCampo) e eventos de performance (EventoPerformanceCampo) do Base44: uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { defDoSelo, estadoInicialSelo, erroDecidirSelo, semanaIso, mesDoDia, baldeDoEvento, limitarPontosEvento, rankingDePontos } from '../src/modulos/campo/selos.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: definição, estado inicial, decisão, períodos, baldes, corte de pontos e ranking', () => {
  assert.equal(defDoSelo('LOJA_PERFEITA', 'LOJA')?.pontos, 8);
  assert.equal(defDoSelo('LOJA_PERFEITA', 'PROMOTOR'), null);
  assert.equal(defDoSelo('DIA_COMPLETO', 'LOJA')?.pontos, 5);
  assert.equal(estadoInicialSelo('CONQUISTA'), 'PENDENTE');
  assert.equal(estadoInicialSelo('PRESENCA'), 'APROVADO');
  assert.equal(erroDecidirSelo({ veEquipa: false, estado: 'PENDENTE' })?.status, 403);
  assert.equal(erroDecidirSelo({ veEquipa: true, estado: 'APROVADO' })?.status, 409);
  assert.equal(erroDecidirSelo({ veEquipa: true, estado: 'PENDENTE' }), null);
  assert.equal(semanaIso('2026-12-14'), '2026-W51');
  assert.equal(semanaIso('2027-01-01'), '2026-W53');
  assert.equal(mesDoDia('2026-12-14'), '2026-12');
  assert.equal(baldeDoEvento('QUIZ_APROVADO'), 'treinamento');
  assert.equal(baldeDoEvento('MERITO_X'), 'merito');
  assert.equal(baldeDoEvento('CHECKIN'), 'operacao');
  assert.equal(limitarPontosEvento(5000), 1000);
  assert.equal(limitarPontosEvento(-5000), -1000);
  const r = rankingDePontos([
    { colaborador_id: 'a', pessoa_nome: 'Ana', tipo: 'CHECKIN', pontos: 5 },
    { colaborador_id: 'b', pessoa_nome: 'Bia', tipo: 'QUIZ', pontos: 20 },
    { colaborador_id: 'a', pessoa_nome: 'Ana', tipo: 'MERITO_DIA', pontos: 10 },
    { pessoa_nome: 'Sem id', tipo: 'CHECKIN', pontos: 99 },
  ]);
  assert.deepEqual(r.map((x) => [x.colaborador_id, x.total, x.operacao, x.treinamento, x.merito]), [['b', 20, 0, 20, 0], ['a', 15, 5, 0, 10]]);
});

test('trava: selo com pontos e estado do servidor, único por dia, só a supervisão decide a conquista, uma só vez', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const base = { acao_id: acao.id, escopo: 'PROMOTOR', referencia_id: 'p1', referencia_nome: 'Ana', periodo_key: '2026-12-14' };
    const s = t.registros.criar(t.gestor1, 'selos_conquista_campo', { ...base, selo_codigo: 'PRESENCA', pontos: 99, estado: 'PENDENTE' });
    assert.equal(s.pontos, 2);
    assert.equal(s.estado, 'APROVADO');
    assert.equal(s.selo_nome, 'Presença');
    assert.equal(s.acao_nome, 'Natal Kero');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'selos_conquista_campo', { ...base, selo_codigo: 'PRESENCA' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'selos_conquista_campo', { ...base, selo_codigo: 'INVENTADO' })).detalhes?.erros?.selo_codigo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'selos_conquista_campo', { ...base, selo_codigo: 'LOJA_PERFEITA' })).detalhes?.erros?.selo_codigo);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'selos_conquista_campo', { ...base, referencia_id: 'p2', selo_codigo: 'PRESENCA' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'selos_conquista_campo', String(s.id), { referencia_id: 'outro' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'selos_conquista_campo', String(s.id))).status >= 400);
    const c = t.registros.criar(t.gestor1, 'selos_conquista_campo', { ...base, selo_codigo: 'CONQUISTA' });
    assert.equal(c.estado, 'PENDENTE');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'selos_conquista_campo', String(s.id), 'aprovar')).status >= 400);
    const ok = t.registros.executarAcao(t.gestor1, 'selos_conquista_campo', String(c.id), 'aprovar') as { estado?: string; decidido_por_nome?: string; decidido_em?: string };
    assert.equal(ok.estado, 'APROVADO');
    assert.ok(ok.decidido_por_nome && ok.decidido_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'selos_conquista_campo', String(c.id), 'recusar')).status >= 400);
  } finally { t.fechar(); }
});

test('trava: evento de performance com pontos cortados, pessoa do servidor, chave única por pessoa e imutável', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia' });
    const e = t.registros.criar(t.gestor1, 'eventos_performance_campo', { colaborador_id: ana.id, tipo: 'CHECKIN', pontos: 5000, chave_idempotencia: 'k1', pessoa_nome: 'X' });
    assert.equal(e.pontos, 1000);
    assert.equal(e.pessoa_nome, 'Ana');
    assert.ok(e.data_hora);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'eventos_performance_campo', { colaborador_id: ana.id, tipo: 'CHECKIN', pontos: 5, chave_idempotencia: 'k1' })).status >= 400);
    assert.equal(t.registros.criar(t.gestor1, 'eventos_performance_campo', { colaborador_id: bia.id, tipo: 'CHECKIN', pontos: 5, chave_idempotencia: 'k1' }).pessoa_nome, 'Bia');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'eventos_performance_campo', { colaborador_id: ana.id, pontos: 5, chave_idempotencia: 'k2' })).detalhes?.erros?.tipo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'eventos_performance_campo', { colaborador_id: 'nao-existe', tipo: 'X', chave_idempotencia: 'k3' })).detalhes?.erros?.colaborador_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'eventos_performance_campo', String(e.id), { tipo: 'OUTRO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'eventos_performance_campo', String(e.id))).status >= 400);
  } finally { t.fechar(); }
});
