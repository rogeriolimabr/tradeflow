// Pontos das ações (PontoAcao e AcaoPonto do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { codigoDoPonto, erroGpsPonto, erroLigacaoPonto, transicaoPontoValida } from '../src/modulos/campo/pontos-acao.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: código, GPS, ligação e estados', () => {
  assert.equal(codigoDoPonto('  kz-01 '), 'KZ-01');
  assert.ok(erroGpsPonto({ latitude: -8, longitude: null, confirmado: false }));
  assert.ok(erroGpsPonto({ latitude: 95, longitude: 13, confirmado: false }));
  assert.ok(erroGpsPonto({ latitude: null, longitude: null, confirmado: true }));
  assert.equal(erroGpsPonto({ latitude: -8.8, longitude: 13.2, confirmado: true }), null);
  assert.equal(erroLigacaoPonto({ pontoAtivo: false })?.campo, 'ponto_id');
  assert.equal(erroLigacaoPonto({ pontoAtivo: true, horarioInicio: '9h', horarioFim: '10:00' })?.campo, 'horario_inicio');
  assert.equal(erroLigacaoPonto({ pontoAtivo: true, horarioInicio: '10:00', horarioFim: '09:00' })?.campo, 'horario_fim');
  assert.equal(erroLigacaoPonto({ pontoAtivo: true, dataInicio: '2026-12-10', dataFim: '2026-12-01' })?.campo, 'data_fim');
  assert.equal(erroLigacaoPonto({ pontoAtivo: true, horarioInicio: '08:00', horarioFim: '17:00' }), null);
  assert.ok(transicaoPontoValida('PLANEADO', 'ATIVO'));
  assert.ok(!transicaoPontoValida('CONCLUIDO', 'ATIVO'));
  assert.ok(!transicaoPontoValida('PLANEADO', 'CONCLUIDO'));
});

test('trava: pontos com código único, só a gestão grava; ligação com nome do servidor, estado que só avança', () => {
  const t = ambiente();
  try {
    const r = t.registros;
    const p = r.criar(t.gestor1, 'pontos_acao', { nome: 'Kero Viana', codigo: ' kv1 ', latitude: -8.9, longitude: 13.3, gps_confirmado: true });
    assert.equal(p.codigo, 'KV1');
    assert.equal(erroDe(() => r.criar(t.gestor1, 'pontos_acao', { nome: 'Outro', codigo: 'KV1' })).detalhes.erros.codigo, 'Já existe um ponto com este código.');
    assert.ok(erroDe(() => r.criar(t.gestor1, 'pontos_acao', { nome: 'X', codigo: 'X1', gps_confirmado: true })).detalhes.erros.latitude);
    assert.ok(erroDe(() => r.criar(t.promotor1, 'pontos_acao', { nome: 'Z', codigo: 'Z1' })).status >= 400);
    const inativo = r.criar(t.gestor1, 'pontos_acao', { nome: 'Velho', codigo: 'V1', status: 'INATIVO' });
    const acao = r.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.ok(erroDe(() => r.criar(t.gestor1, 'acao_pontos', { acao_id: acao.id, ponto_id: inativo.id })).detalhes.erros.ponto_id);
    const l = r.criar(t.gestor1, 'acao_pontos', { acao_id: acao.id, ponto_id: p.id, ponto_nome: 'Falso', horario_inicio: '08:00', horario_fim: '17:00' });
    assert.equal(l.ponto_nome, 'Kero Viana');
    assert.equal(l.status, 'PLANEADO');
    assert.ok(erroDe(() => r.criar(t.gestor1, 'acao_pontos', { acao_id: acao.id, ponto_id: p.id })).detalhes.erros.ponto_id);
    assert.ok(erroDe(() => r.atualizar(t.gestor1, 'acao_pontos', String(l.id), { status: 'CONCLUIDO' })).detalhes.erros.status);
    assert.equal(r.atualizar(t.gestor1, 'acao_pontos', String(l.id), { status: 'ATIVO' }).status, 'ATIVO');
    assert.ok(erroDe(() => r.atualizar(t.gestor1, 'acao_pontos', String(l.id), { status: 'PLANEADO' })).detalhes.erros.status);
    assert.ok(erroDe(() => r.criar(t.promotor1, 'acao_pontos', { acao_id: acao.id, ponto_id: inativo.id })).status >= 400);
  } finally { t.fechar(); }
});
