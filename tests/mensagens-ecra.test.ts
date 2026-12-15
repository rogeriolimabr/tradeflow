// T50l — regras puras do ecrã de Mensagens do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarMensagens, previaDaMensagem, resumoDeMensagens } from '../src/modulos/campo/mensagens-ecra.ts';

test('mensagens: por ler primeiro, depois a mais recente', () => {
  const o = ordenarMensagens([
    { id: '1', lida_em: '2026-12-15T08:00:00Z', criado_em: '2026-12-15T07:00:00Z' },
    { id: '2', criado_em: '2026-12-13T07:00:00Z' },
    { id: '3', criado_em: '2026-12-14T07:00:00Z' },
  ]);
  assert.deepEqual(o.map((m) => m.id), ['3', '2', '1']);
});

test('mensagens: por ler só conta as do próprio utilizador e nada sem utilizador', () => {
  const m = [{ id: '1', para_user_id: 'u1' }, { id: '2', para_user_id: 'u2' }, { id: '3', para_user_id: 'u1', lida_em: '2026-12-15T08:00:00Z' }];
  assert.deepEqual(resumoDeMensagens(m, 'u1'), { total: 3, porLer: 1 });
  assert.deepEqual(resumoDeMensagens(m), { total: 3, porLer: 0 });
});

test('mensagens: prévia curta não parte palavras e junta espaços', () => {
  assert.equal(previaDaMensagem('  olá   mundo '), 'olá mundo');
  assert.equal(previaDaMensagem('aaaa bbbb cccc dddd', 10), 'aaaa bbbb…');
  assert.equal(previaDaMensagem(null), '');
});
