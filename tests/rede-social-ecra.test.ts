import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comentariosPorPost, feedVisivel, storiesAtivos } from '../src/modulos/organizacao/rede-social-ecra.ts';

test('rede social: feed esconde removidos e arquivados e ordena do mais recente', () => {
  const f = feedVisivel([
    { id: 'a', criado_em: '2026-12-14T10:00:00Z' }, { id: 'b', criado_em: '2026-12-15T10:00:00Z' },
    { id: 'c', moderacao_status: 'REJEITADO', criado_em: '2026-12-15T11:00:00Z' }, { id: 'd', arquivado: true },
  ]);
  assert.deepEqual(f.map((p) => p.id), ['b', 'a']);
});

test('rede social: comentários contam por publicação sem arquivados nem órfãos', () => {
  const m = comentariosPorPost([{ id: '1', post_id: 'a' }, { id: '2', post_id: 'a' }, { id: '3', post_id: 'b', arquivado: true }, { id: '4' }]);
  assert.equal(m.get('a'), 2);
  assert.equal(m.has('b'), false);
});

test('rede social: stories só os não expirados, com contagem de quem viu (JSON inválido = 0)', () => {
  const agora = new Date('2026-12-15T12:00:00Z');
  const s = storiesAtivos([
    { id: '1', expira_em: '2026-12-15T20:00:00Z', visualizacoes: '["u1","u2"]' },
    { id: '2', expira_em: '2026-12-15T11:59:00Z' }, { id: '3' },
    { id: '4', expira_em: '2026-12-15T13:00:00Z', visualizacoes: 'lixo' }, { id: '5', expira_em: '2026-12-16T00:00:00Z', arquivado: true },
  ], agora);
  assert.deepEqual(s.map((x) => [x.id, x.vistas]), [['4', 0], ['1', 2]]);
});
