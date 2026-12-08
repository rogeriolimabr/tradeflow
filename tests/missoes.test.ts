// Missão diária (réplica de MissaoDiaria.jsx / criarMissaoEquipa do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroTransicao, evidenciaEmFalta, lerTiposEvidencia } from '../src/modulos/campo/missoes.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: tipos de evidência vazios ou inválidos; sem exigir evidência fica FOTO', () => {
  assert.deepEqual(lerTiposEvidencia('[]'), ['FOTO']);
  assert.equal(lerTiposEvidencia('["XPTO"]'), null);
  assert.equal(erroTransicao('PENDENTE', 'CONCLUIDA', true) !== null, true);
  assert.equal(erroTransicao('EM_VALIDACAO', 'CONCLUIDA', false), 'Só a supervisão valida a missão.');
  assert.equal(evidenciaEmFalta(['FOTO'], {}), 'Foto obrigatória para esta missão.');
  assert.equal(evidenciaEmFalta(['FOTO', 'COMENTARIO'], {}), null);
});

test('trava: título obrigatório; nasce PENDENTE com data de hoje e só a supervisão cria', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: '   ' })).detalhes.erros.titulo);
    const m = t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: ' Abastecer zona A ', status: 'CONCLUIDA', validada_por: 'x', exige_evidencia: false, evidencia_tipos: '["GPS"]' });
    assert.equal(m.titulo, 'Abastecer zona A');
    assert.equal(m.status, 'PENDENTE');
    assert.equal(m.validada_por ?? null, null);
    assert.equal(m.data, new Date().toISOString().slice(0, 10));
    assert.equal(m.evidencia_tipos, '["FOTO"]');
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'missoes_diarias', { titulo: 'X' })).status, 403);
  } finally { t.fechar(); }
});

test('trava: fluxo PENDENTE → EM_EXECUCAO → EM_VALIDACAO exige a evidência pedida; promotor não valida', () => {
  const t = ambiente();
  try {
    const p = { ...t.promotor1, colaborador_id: 'col-p1' };
    const m = t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'M', evidencia_tipos: '["FOTO","GPS","QUANTIDADE"]' });
    assert.ok(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO' })).detalhes.erros.status);
    t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_EXECUCAO' });
    assert.match(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO' })).detalhes.erros.status ?? '', /Foto/);
    assert.match(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO', evidencia_url: 'u' })).detalhes.erros.status ?? '', /GPS/);
    assert.match(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO', evidencia_url: 'u', evidencia_gps: '{"lat":-8.8,"lng":13.2}' })).detalhes.erros.status ?? '', /Quantidade/);
    const v = t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO', evidencia_url: 'u', evidencia_gps: '{"lat":-8.8,"lng":13.2}', evidencia_quantidade: 15 });
    assert.equal(v.status, 'EM_VALIDACAO');
    assert.equal(v.evidencia_tipo, 'FOTO');
    assert.ok(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'CONCLUIDA' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: validação carimbada pelo servidor; correção exige texto e permite reenviar; concluída não se reabre', () => {
  const t = ambiente();
  try {
    const p = { ...t.promotor1, colaborador_id: 'col-p1' };
    const m = t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'M' });
    t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_EXECUCAO' });
    t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO', evidencia_url: 'u' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'missoes_diarias', m.id, { status: 'CORRECAO_SOLICITADA' })).detalhes.erros.feedback_validador);
    const c = t.registros.atualizar(t.gestor1, 'missoes_diarias', m.id, { status: 'CORRECAO_SOLICITADA', feedback_validador: 'Foto desfocada' });
    assert.equal(c.validada_por, t.gestor1.id);
    t.registros.atualizar(p, 'missoes_diarias', m.id, { status: 'EM_VALIDACAO', evidencia_url: 'u2' });
    const ok = t.registros.atualizar(t.gestor1, 'missoes_diarias', m.id, { status: 'CONCLUIDA', validada_por: 'falso', data_validacao: '2000-01-01T00:00:00Z' });
    assert.equal(ok.validada_por, t.gestor1.id);
    assert.notEqual(ok.data_validacao, '2000-01-01T00:00:00Z');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'missoes_diarias', m.id, { status: 'PENDENTE' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: promotor só vê missões do seu público ou atribuídas a ele e não mexe nas de outro', () => {
  const t = ambiente();
  try {
    const cOutro = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Outro', funcao: 'PROMOTOR' });
    const cMeu = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Meu', funcao: 'PROMOTOR' });
    const p = { ...t.promotor1, colaborador_id: cMeu.id };
    t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'Para todos' });
    t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'Só supervisores', publico: 'SUPERVISOR' });
    assert.deepEqual(t.registros.listar(p, 'missoes_diarias').itens.map((x) => String(x.titulo)), ['Para todos']);
    assert.equal(t.registros.listar(t.gestor1, 'missoes_diarias').itens.length, 2);
    const outro = t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'Do outro', promotor_id: cOutro.id });
    assert.ok(erroDe(() => t.registros.atualizar(p, 'missoes_diarias', outro.id, { status: 'EM_EXECUCAO' })).detalhes.erros.status);
    const minha = t.registros.criar(t.gestor1, 'missoes_diarias', { titulo: 'Minha', promotor_id: cMeu.id });
    assert.equal(t.registros.atualizar(p, 'missoes_diarias', minha.id, { status: 'EM_EXECUCAO', titulo: 'Mudado' }).titulo, 'Minha');
  } finally { t.fechar(); }
});
