import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corpoCandidatura, postsParaCandidatar } from '../src/modulos/organizacao/candidatura-ecra.ts';

const video = JSON.stringify([{ tipo: 'video', url: 'x' }]);
const base = { autor_id: 'u1', anexos: video, texto: 'Dica #OuroDaSemana' };

test('candidatar: só posts meus, com vídeo e tag, no feed e sem candidatura', () => {
  const r = postsParaCandidatar([
    { id: 'a', ...base, criado_em: '2026-12-01' },
    { id: 'b', ...base, criado_em: '2026-12-03' },
    { id: 'c', ...base, autor_id: 'u2' },
    { id: 'd', ...base, texto: 'sem tag' },
    { id: 'e', ...base, anexos: '[]' },
    { id: 'f', ...base, moderacao_status: 'REJEITADO' },
    { id: 'g', ...base, arquivado: true },
    { id: 'h', ...base },
  ], 'u1', '#ouroDaSemana', [{ post_id: 'h', status: 'RECEBIDA' }]);
  assert.deepEqual(r.map((p) => p.id), ['b', 'a']);
});

test('candidatar: candidatura desclassificada liberta o post; sem tag aceita qualquer texto; sem autor nada', () => {
  assert.deepEqual(postsParaCandidatar([{ id: 'a', ...base }], 'u1', undefined, [{ post_id: 'a', status: 'DESCLASSIFICADA' }]).map((p) => p.id), ['a']);
  assert.deepEqual(postsParaCandidatar([{ id: 'a', ...base }], null, '#x', []), []);
  assert.deepEqual(postsParaCandidatar([{ id: 'a', ...base, anexos: null, link_externo: 'https://youtu.be/x' }], 'u1', undefined, []).map((p) => p.id), ['a']);
});

test('corpo da candidatura exige as duas ids', () => {
  assert.deepEqual(corpoCandidatura('p', 'c'), { post_id: 'p', campanha_id: 'c' });
  assert.equal(corpoCandidatura('', 'c'), null);
});
