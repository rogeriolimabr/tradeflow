// T50 — regras puras do ecrã do Guia do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { semanasComGuia, slidesDaSemana, type SlideBruto } from '../src/modulos/campo/guia-ecra.ts';

const s = (id: string, o: Partial<SlideBruto> = {}): SlideBruto => ({ id, semana: 1, titulo: id, ...o });

test('semanas: só com slide ativo para a função, ordenadas e entre 1 e 4', () => {
  const r = semanasComGuia([s('a', { semana: 3 }), s('b', { semana: 1, funcoes: '["SUPERVISOR"]' }), s('c', { semana: 2, ativo: false }), s('d', { semana: 9 })], 'PROMOTOR');
  assert.deepEqual(r, [3]);
  assert.deepEqual(semanasComGuia([s('b', { semana: 1, funcoes: '["SUPERVISOR"]' })], ''), [1]);
});

test('slides: por ordem, função vazia vê tudo, listas inválidas ficam vazias', () => {
  const lista = [s('b', { ordem: 2, passos: '["x","y"]' }), s('a', { ordem: 1, funcoes: '["SUPERVISOR"]', bloqueios: '[{"msg":"Não avance","tipo":"erro"}]' }), s('c', { ordem: 3, passos: 'lixo' })];
  assert.deepEqual(slidesDaSemana(lista, 1, 'PROMOTOR').map((x) => x.id), ['b', 'c']);
  assert.deepEqual(slidesDaSemana(lista, 1, '').map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(slidesDaSemana(lista, 1, '')[0]?.bloqueios, [{ msg: 'Não avance', tipo: 'erro' }]);
  assert.deepEqual(slidesDaSemana(lista, 1, '')[2]?.passos, []);
});
