// Formação (réplica de Treinamento/RespostaQuiz/CertificadoCurso do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { extrairYoutubeId, pontuarQuiz, gerarCodigoCertificado } from '../src/modulos/organizacao/recursos/formacao.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const trein = t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'Exposição', youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', semana: 3 });
  const resp = (u: Parameters<typeof t.registros.criar>[0], acertos: number, total = 10) => t.registros.criar(u, 'respostas_quiz', { treinamento_id: trein.id, acertos, total });
  return { ...t, trein, resp };
}

test('regras puras: ID do YouTube, score e código do certificado', () => {
  assert.equal(extrairYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=5'), 'dQw4w9WgXcQ');
  assert.equal(extrairYoutubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extrairYoutubeId('https://vimeo.com/123'), null);
  assert.deepEqual(pontuarQuiz(7, 10), { score: 70, aprovado: true });
  assert.deepEqual(pontuarQuiz(6, 10), { score: 60, aprovado: false });
  assert.match(gerarCodigoCertificado(2026), /^TF-2026-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
});

test('trava: só o admin cria treinamentos; link tem de ser do YouTube e o ID vem do servidor', () => {
  const t = cenario();
  try {
    assert.equal(t.trein.youtube_id, 'dQw4w9WgXcQ');
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'treinamentos', { titulo: 'x', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' })).status, 403);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'x', youtube_url: 'https://vimeo.com/1' })).detalhes.erros.youtube_url);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'x', youtube_url: 'https://youtu.be/dQw4w9WgXcQ', semana: 60 })).detalhes.erros.semana);
  } finally { t.fechar(); }
});

test('trava: o servidor calcula score e aprovação (70 %) e carimba quem respondeu', () => {
  const t = cenario();
  try {
    const a = t.resp(t.promotor1, 7);
    assert.equal(a.score, 70); assert.equal(a.aprovado, true); assert.equal(a.usuario_id, t.promotor1.id);
    const b = t.registros.criar(t.promotor1, 'respostas_quiz', { treinamento_id: t.trein.id, acertos: 6, total: 10, score: 100, aprovado: true, usuario_id: 'outro' });
    assert.equal(b.score, 60); assert.equal(b.aprovado, false); assert.equal(b.usuario_id, t.promotor1.id);
  } finally { t.fechar(); }
});

test('trava: acertos não passam o total, treinamento ativo e resultado não se altera', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.resp(t.promotor1, 11)).detalhes.erros.acertos);
    const r = t.resp(t.promotor1, 5);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'respostas_quiz', r.id, { acertos: 10 })).status, 403);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'respostas_quiz', r.id, { acertos: 10 })).status >= 400);
    t.registros.atualizar(t.admin, 'treinamentos', t.trein.id, { status: 'INATIVO' });
    assert.ok(erroDe(() => t.resp(t.promotor1, 8)).detalhes.erros.treinamento_id);
  } finally { t.fechar(); }
});

test('trava: cada colaborador só vê os seus resultados; a gestão vê todos', () => {
  const t = cenario();
  try {
    t.resp(t.promotor1, 8); t.resp({ ...t.promotor1, id: 'u-p2', nome: 'P2' }, 9);
    assert.equal(t.registros.listar(t.promotor1, 'respostas_quiz', {}).itens.length, 1);
    assert.equal(t.registros.listar(t.gestor1, 'respostas_quiz', {}).itens.length, 2);
  } finally { t.fechar(); }
});

test('trava: certificado só para quiz aprovado, uma vez, com código único do servidor; só o admin emite', () => {
  const t = cenario();
  try {
    const ok = t.resp(t.promotor1, 9); const mau = t.resp(t.promotor1, 3);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'certificados_curso', { empresa_id: t.emp1.id, resposta_quiz_id: mau.id })).detalhes.erros.resposta_quiz_id);
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'certificados_curso', { resposta_quiz_id: ok.id })).status, 403);
    const cg = t.registros.criar(t.admin, 'certificados_curso', { empresa_id: t.emp1.id, resposta_quiz_id: t.resp(t.promotor1, 8).id });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'certificados_curso', cg.id, { estado: 'REVOGADO', motivo: 'x' })).detalhes.erros.estado);
    const c = t.registros.criar(t.admin, 'certificados_curso', { empresa_id: t.emp1.id, resposta_quiz_id: ok.id, codigo_unico: 'FALSO', usuario_id: 'outro' });
    assert.match(String(c.codigo_unico), /^TF-\d{4}-/); assert.equal(c.usuario_id, t.promotor1.id); assert.equal(c.estado, 'VALIDO'); assert.equal(c.valido, true); assert.equal(c.score, 90);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'certificados_curso', { empresa_id: t.emp1.id, resposta_quiz_id: ok.id })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'certificados_curso', {}).itens.length, 2);
  } finally { t.fechar(); }
});

test('trava: revogar exige motivo, carimba quem/quando e não se desfaz; código e resultado não mudam', () => {
  const t = cenario();
  try {
    const c = t.registros.criar(t.admin, 'certificados_curso', { empresa_id: t.emp1.id, resposta_quiz_id: t.resp(t.promotor1, 10).id });
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'certificados_curso', c.id, { estado: 'REVOGADO' })).detalhes.erros.motivo);
    const r = t.registros.atualizar(t.admin, 'certificados_curso', c.id, { estado: 'REVOGADO', motivo: 'Fraude', codigo_unico: 'X' });
    assert.equal(r.valido, false); assert.equal(r.revogado_por, t.admin.id); assert.ok(r.revogado_em); assert.equal(r.codigo_unico, c.codigo_unico);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'certificados_curso', c.id, { estado: 'VALIDO' })).detalhes.erros.estado);
  } finally { t.fechar(); }
});
