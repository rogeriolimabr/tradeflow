// Presença por ação (RegistroPresencaAcao / presencaAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroFotoCheckin, erroMotivo, partesLocais } from '../src/modulos/campo/presenca-acao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_tipo: 'PROMOTORA', pessoa_id: ana.id });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  const base = { acao_id: acao.id, request_id: 'r1', foto_checkin_uri: 'blob://f1' };
  return { t, acao, ana, promotor, base };
}

test('regras puras: hora de Luanda, foto e motivo', () => {
  assert.deepEqual(partesLocais(new Date('2026-12-08T23:30:00Z')), { data: '2026-12-09', hora: '00:30' });
  assert.ok(erroFotoCheckin('', ''));
  assert.ok(erroFotoCheckin('', 'PREGUICA'));
  assert.equal(erroFotoCheckin('', 'ERRO_UPLOAD'), null);
  assert.equal(erroFotoCheckin('x', ''), null);
  assert.ok(erroMotivo('abc'));
  assert.equal(erroMotivo(' cinco '), null);
});

test('trava: check-in com dia, hora, estado e nomes do servidor, e só em nome da própria pessoa', () => {
  const { t, promotor, base, ana } = cenario();
  try {
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const p = t.registros.criar(promotor, 'registos_presenca_acao', { ...base, colaborador_id: outra.id, status: 'CONCLUIDO', data_local: '2000-01-01', colaborador_nome: 'X' });
    assert.equal(p.status, 'CHECKIN');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.notEqual(p.data_local, '2000-01-01');
    assert.match(String(p.checkin_hora_local), /^\d\d:\d\d$/);
  } finally { t.fechar(); }
});

test('trava: sem vínculo ativo na ação ou com ação cancelada o check-in é recusado', () => {
  const { t, acao, promotor, base } = cenario();
  try {
    const outraAcao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', { ...base, acao_id: outraAcao.id })).detalhes?.erros?.colaborador_id);
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { status: 'cancelada' });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', base)).detalhes?.erros?.acao_id);
  } finally { t.fechar(); }
});

test('trava: foto da loja obrigatória (só falha técnica da lista a dispensa)', () => {
  const { t, promotor, acao } = cenario();
  try {
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', { acao_id: acao.id, request_id: 'a' })).detalhes?.erros?.foto_checkin_uri);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', { acao_id: acao.id, request_id: 'a', motivo_sem_foto: 'NAO_QUIS' })).detalhes?.erros?.foto_checkin_uri);
    const ok = t.registros.criar(promotor, 'registos_presenca_acao', { acao_id: acao.id, request_id: 'a', motivo_sem_foto: 'ERRO_UPLOAD' });
    assert.equal(ok.status, 'CHECKIN');
  } finally { t.fechar(); }
});

test('trava: um check-in por pessoa, ação e dia; reenvio com o mesmo request_id não duplica', () => {
  const { t, promotor, base } = cenario();
  try {
    t.registros.criar(promotor, 'registos_presenca_acao', base);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', { ...base, request_id: 'r2' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_presenca_acao', base)));
  } finally { t.fechar(); }
});

test('trava: check-out fecha CONCLUIDO uma só vez, com hora do servidor', () => {
  const { t, promotor, base } = cenario();
  try {
    const p = t.registros.criar(promotor, 'registos_presenca_acao', base);
    const f = t.registros.executarAcao(promotor, 'registos_presenca_acao', String(p.id), 'checkout') as { status: string; checkout_at: string };
    assert.equal(f.status, 'CONCLUIDO');
    assert.ok(f.checkout_at);
    assert.ok([403, 409].includes(erroDe(() => t.registros.executarAcao(promotor, 'registos_presenca_acao', String(p.id), 'checkout')).status)); // já fechada: a ação deixa de existir ou dá conflito
  } finally { t.fechar(); }
});

test('trava: sair sem concluir exige motivo; fecho forçado só da supervisão e com justificação', () => {
  const { t, promotor, base } = cenario();
  try {
    const p = t.registros.criar(promotor, 'registos_presenca_acao', base);
    assert.equal(erroDe(() => t.registros.executarAcao(promotor, 'registos_presenca_acao', String(p.id), 'sair_sem_concluir')).status, 422);
    assert.equal(erroDe(() => t.registros.executarAcao(promotor, 'registos_presenca_acao', String(p.id), 'forcar_fecho')).status, 403);
    t.registros.atualizar(promotor, 'registos_presenca_acao', String(p.id), { motivo_saida: 'Loja fechou cedo' });
    assert.equal((t.registros.executarAcao(promotor, 'registos_presenca_acao', String(p.id), 'sair_sem_concluir') as { status: string }).status, 'SAIU_SEM_CONCLUIR');
    const rita = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: base.acao_id, pessoa_tipo: 'PROMOTORA', pessoa_id: rita.id });
    const q = t.registros.criar(t.gestor1, 'registos_presenca_acao', { ...base, request_id: 'g', colaborador_id: rita.id });
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'registos_presenca_acao', String(q.id), 'forcar_fecho')).status, 422);
  } finally { t.fechar(); }
});

test('trava: depois do check-in o registo não se altera (só os textos de saída com a visita aberta)', () => {
  const { t, promotor, base } = cenario();
  try {
    const p = t.registros.criar(promotor, 'registos_presenca_acao', base);
    const e = t.registros.atualizar(promotor, 'registos_presenca_acao', String(p.id), { status: 'CONCLUIDO', ponto: 'Outra loja', checkin_hora_local: '01:00' });
    assert.equal(e.status, 'CHECKIN');
    assert.equal(e.ponto, p.ponto ?? null);
    assert.equal(e.checkin_hora_local, p.checkin_hora_local);
  } finally { t.fechar(); }
});
