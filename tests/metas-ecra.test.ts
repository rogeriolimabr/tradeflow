import { test } from 'node:test';
import assert from 'node:assert/strict';
import { larguraBarra, mesVizinho, textoCumprimento } from '../src/modulos/quero/metas-ecra.ts';

test('barra: entre 0 e 100, sem meta fica vazia', () => {
  assert.equal(larguraBarra(42.5), 43);
  assert.equal(larguraBarra(250), 100);
  assert.equal(larguraBarra(-10), 0);
  assert.equal(larguraBarra(null), 0);
});

test('texto do cumprimento e navegação por meses', () => {
  assert.equal(textoCumprimento({ user_id: 'a', resultado: 1, cumprimento_percent: null, meta: null }), 'Sem meta ativa');
  assert.match(textoCumprimento({ user_id: 'a', resultado: 1, cumprimento_percent: 42.5, meta: { valor_meta: 10 } }), /^42,5% da meta$/);
  assert.equal(mesVizinho('2026-12', 1), '2027-01');
  assert.equal(mesVizinho('2026-01', -1), '2025-12');
});
