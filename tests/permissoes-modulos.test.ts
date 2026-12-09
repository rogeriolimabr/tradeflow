// TNAVd: secções por módulo e «marcar tudo do módulo» na tela de permissões.
import test from 'node:test';
import assert from 'node:assert/strict';
import { type ModuloComPermissoes, secoesPorModulo, estadoDaSecao, marcarSecao, SECAO_GERAL } from '../src/nucleo/permissoes-modulos.ts';
import { CATALOGO_PERMISSOES } from '../src/nucleo/registro.ts';
import { MODULOS } from '../src/modulos/index.js';

const catalogo = { a: ['ler', 'criar'], b: ['ler'], cap: ['editar'], solta: ['ler'] };
const modulos: ModuloComPermissoes[] = [
  { nome: 'm1', rotulo: 'Um', recursos: [{ nome: 'a' }, { nome: 'b' }], permissoes: { gestor: { a: ['ler'], cap: ['editar'] } } },
  { nome: 'm2', rotulo: 'Dois', recursos: [{ nome: 'b' }], permissoes: { gestor: {} } },
];

test('cada chave fica no primeiro módulo que a declara; o resto vai para «Geral»', () => {
  const s = secoesPorModulo(modulos, catalogo);
  assert.deepEqual(s.map((x) => [x.modulo, x.chaves]), [['m1', ['a', 'b', 'cap']], [SECAO_GERAL, ['solta']]]);
});

test('o catálogo real fica todo coberto, sem chave repetida entre secções', () => {
  const s = secoesPorModulo(MODULOS, CATALOGO_PERMISSOES);
  const todas = s.flatMap((x) => x.chaves);
  assert.equal(new Set(todas).size, todas.length);
  assert.deepEqual([...todas].sort(), Object.keys(CATALOGO_PERMISSOES).sort());
});

test('marcar tudo só liga o que se pode conceder e desmarcar tira tudo o que estava ligado', () => {
  const concede = (a: string, c: string) => !(c === 'a' && a === 'criar');
  const ligado = marcarSecao({}, ['a', 'b'], catalogo, true, concede);
  assert.deepEqual(ligado, { a: ['ler'], b: ['ler'] });
  assert.equal(estadoDaSecao(ligado, ['a', 'b'], catalogo, concede), 'todas');
  assert.equal(estadoDaSecao({ b: ['ler'] }, ['a', 'b'], catalogo, concede), 'algumas');
  assert.equal(estadoDaSecao({}, ['a', 'b'], catalogo, concede), 'nenhuma');
  // desmarcar remove também o que o utilizador não poderia conceder, e preserva as outras secções
  assert.deepEqual(marcarSecao({ a: ['criar', 'ler'], cap: ['editar'] }, ['a', 'b'], catalogo, false, concede), { cap: ['editar'] });
});
