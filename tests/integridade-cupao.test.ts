// Integridade dos cupões (ErroCupaoDetectado e PendenciaCupao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroResolverPendencia, erroTratarErroCupao } from '../src/modulos/campo/integridade-cupao.ts';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('regras puras: só a supervisão trata; estado final não muda; pendência resolve-se uma vez', () => {
  assert.equal(erroTratarErroCupao({ veEquipa: false, estado: 'PENDENTE', novo: 'CORRIGIDO' })?.status, 403);
  assert.equal(erroTratarErroCupao({ veEquipa: true, estado: 'CORRIGIDO', novo: 'IGNORADO' })?.status, 409);
  assert.equal(erroTratarErroCupao({ veEquipa: true, estado: 'EM_ANALISE', novo: 'EM_ANALISE' })?.status, 409);
  assert.equal(erroTratarErroCupao({ veEquipa: true, estado: 'EM_ANALISE', novo: 'CORRIGIDO' }), null);
  assert.equal(erroResolverPendencia({ veEquipa: false, resolvido: false })?.status, 403);
  assert.equal(erroResolverPendencia({ veEquipa: true, resolvido: true })?.status, 409);
  assert.equal(erroResolverPendencia({ veEquipa: true, resolvido: false }), null);
});

test('trava: erro de cupão nasce PENDENTE com nome da ação do servidor; tratado uma só vez; não se arquiva; promotora não vê', () => {
  const { t, acao, promotor } = cenario();
  try {
    const e = t.registros.criar(t.gestor1, 'erros_cupao_detectado', { acao_id: acao.id, tipo_erro: 'DUPLICADO', numero_afetado: '51234', status: 'CORRIGIDO', acao_nome: 'X', corrigido_por_nome: 'y' });
    assert.equal(e.status, 'PENDENTE');
    assert.equal(e.acao_nome, 'Natal Kero');
    assert.equal(e.corrigido_por_nome, null);
    assert.ok(e.data_analise);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'erros_cupao_detectado', { acao_id: 'nao-existe', tipo_erro: 'OUTRO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'erros_cupao_detectado', String(e.id), 'corrigir')).status >= 400);
    const em = t.registros.executarAcao(t.gestor1, 'erros_cupao_detectado', String(e.id), 'analisar') as { status?: string };
    assert.equal(em.status, 'EM_ANALISE');
    const ed = t.registros.atualizar(t.gestor1, 'erros_cupao_detectado', String(e.id), { tipo_erro: 'OUTRO', nota_correcao: 'ver talão' });
    assert.equal(ed.tipo_erro, 'DUPLICADO');
    assert.equal(ed.nota_correcao, 'ver talão');
    const c = t.registros.executarAcao(t.gestor1, 'erros_cupao_detectado', String(e.id), 'corrigir') as { status?: string; corrigido_por_nome?: string | null };
    assert.equal(c.status, 'CORRIGIDO');
    assert.ok(c.corrigido_por_nome);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'erros_cupao_detectado', String(e.id), 'ignorar')).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'erros_cupao_detectado', String(e.id))).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'erros_cupao_detectado', { acao_id: acao.id, tipo_erro: 'OUTRO' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pendência nasce por resolver em nome da promotora; só a supervisão resolve, uma só vez; não se arquiva', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const p = t.registros.criar(promotor, 'pendencias_cupao', { acao_id: acao.id, colaborador_id: outra.id, tipo: 'FECHO_DECLARADO_DIVERGENTE', mensagem: 'Faltam 3', saldo_sistema: 10, declarado: 7, resolvido: true });
    assert.equal(p.resolvido, false);
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.promotora_nome, 'Ana');
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.ok(p.data);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'pendencias_cupao', String(p.id), 'resolver')).status >= 400);
    const r = t.registros.executarAcao(t.gestor1, 'pendencias_cupao', String(p.id), 'resolver') as { resolvido?: boolean; resolvido_por_nome?: string | null };
    assert.equal(r.resolvido, true);
    assert.ok(r.resolvido_por_nome);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'pendencias_cupao', String(p.id), 'resolver')).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pendencias_cupao', String(p.id))).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pendencias_cupao', { acao_id: 'nao-existe', tipo: 'DIVERGENCIA_CONFERENCIA', mensagem: 'x' })).status >= 400);
  } finally { t.fechar(); }
});
