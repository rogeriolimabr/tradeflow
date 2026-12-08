// Candidatura por vídeo/tag (campanhasCandidatarVideo): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { semanaISO, validarCandidatura, postTemTag, postTemVideo, type CampanhaParaCandidatura, type ContextoCandidatura, type PostParaCandidatura } from '../src/modulos/organizacao/candidatura-video.ts';

const camp: CampanhaParaCandidatura = { ativa: true, tipo: 'VIDEO_DICA_OURO', cliente_id: 'c1', tag: '#DicaOuro' };
const post: PostParaCandidatura = { autor_id: 'u1', texto: 'Olha isto #dicaouro', anexos: [{ tipo: 'video/mp4' }] };
const ctx = (extra: Partial<ContextoCandidatura> = {}): ContextoCandidatura =>
  ({ usuario_id: 'u1', empresa_id: 'c1', agora: new Date('2026-12-08T10:00:00Z'), participacoes: [], tem_ponto_hoje: true, tem_visita_fechada_hoje: true, ...extra });
const erro = (r: ReturnType<typeof validarCandidatura>) => (r.ok ? '' : r.erro);

test('semana ISO: segunda começa a semana; virada de ano', () => {
  assert.equal(semanaISO(new Date('2026-12-08T10:00:00Z')), '2026-W50');
  assert.equal(semanaISO(new Date('2026-12-07T00:00:00Z')), '2026-W50');
  assert.equal(semanaISO(new Date('2026-12-06T23:00:00Z')), '2026-W49');
  assert.equal(semanaISO(new Date('2027-01-01T12:00:00Z')), '2026-W53');
});

test('vídeo: anexo de vídeo ou ligação youtu/vimeo/.mp4; texto simples não', () => {
  assert.equal(postTemVideo({ autor_id: 'u', anexos: [{ tipo: 'imagem' }] }), false);
  assert.equal(postTemVideo({ autor_id: 'u', link_externo: 'https://youtu.be/x' }), true);
});

test('tag: sem cardinal e sem maiúsculas; no texto ou na ligação; campanha sem tag aceita tudo', () => {
  assert.equal(postTemTag(post, '#DicaOuro'), true);
  assert.equal(postTemTag({ autor_id: 'u', link_externo: 'https://x/dicaouro.mp4' }, 'dicaouro'), true);
  assert.equal(postTemTag({ autor_id: 'u', texto: 'nada' }, '#dicaouro'), false);
  assert.equal(postTemTag({ autor_id: 'u' }, undefined), true);
});

test('candidatura válida devolve a semana', () => {
  assert.deepEqual(validarCandidatura(camp, post, ctx(), 'p1'), { ok: true, semana: '2026-W50' });
});

test('trava: campanha inativa, não de vídeo, outra empresa, post de outra pessoa', () => {
  assert.equal(erro(validarCandidatura({ ...camp, ativa: false }, post, ctx(), 'p1')), 'Campanha inativa');
  assert.equal(erro(validarCandidatura({ ...camp, tipo: 'MAIS_ATIVO' }, post, ctx(), 'p1')), 'Candidatura só em campanhas de vídeo');
  assert.equal(erro(validarCandidatura(camp, post, ctx({ empresa_id: 'c2' }), 'p1')), 'Só podes candidatar-te a campanhas da tua empresa');
  assert.equal(erro(validarCandidatura(camp, { ...post, autor_id: 'u2' }, ctx(), 'p1')), 'Só podes candidatar o teu próprio post');
});

test('trava: não é vídeo, falta a tag', () => {
  assert.equal(erro(validarCandidatura(camp, { autor_id: 'u1', texto: '#dicaouro' }, ctx(), 'p1')), 'O post tem de ser um vídeo');
  assert.equal(erro(validarCandidatura(camp, { ...post, texto: 'sem tag' }, ctx(), 'p1')), 'O vídeo tem de incluir a tag #DicaOuro');
});

test('trava: um vídeo por semana (desclassificada não conta) e post repetido', () => {
  const sem: ContextoCandidatura['participacoes'] = [{ colaborador_id: 'u1', semana: '2026-W50', status: 'RECEBIDA', post_id: 'p0' }];
  assert.equal(erro(validarCandidatura(camp, post, ctx({ participacoes: sem }), 'p1')), 'Já candidataste um vídeo esta semana');
  assert.equal(validarCandidatura(camp, post, ctx({ participacoes: [{ colaborador_id: 'u1', semana: '2026-W50', status: 'DESCLASSIFICADA', post_id: 'p0' }] }), 'p1').ok, true);
  assert.equal(erro(validarCandidatura(camp, post, ctx({ participacoes: [{ colaborador_id: 'u9', semana: '2026-W49', status: 'RECEBIDA', post_id: 'p1' }] }), 'p1')), 'Este vídeo já está candidatado');
});

test('trava: precisa de ponto e de visita fechada hoje', () => {
  assert.equal(erro(validarCandidatura(camp, post, ctx({ tem_ponto_hoje: false }), 'p1')), 'Precisas de ter ponto batido hoje');
  assert.equal(erro(validarCandidatura(camp, post, ctx({ tem_visita_fechada_hoje: false }), 'p1')), 'Precisas de ter a visita fechada hoje');
});
