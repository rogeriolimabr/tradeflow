// TNAVa — navegação por módulos: filtro por permissão, módulo do endereço, menu do módulo e módulo ativo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosVisiveis, moduloDoCaminho, gruposDoModulo, moduloAtivo, destinoDoModuloUnico, menuDoModulo } from '../src/nucleo/modulos-navegacao.ts';
import '../src/nucleo/registro.ts';
import { MODULOS } from '../src/modulos/index.js';
import { definirModulo } from '../src/nucleo/definir.ts';

const mod = (nome: string, recursos: string[]) => ({ nome, rotulo: nome, icone: 'caixa', descricao: '', cor: 'neutra', recursos: recursos.map((r) => ({ nome: r })) });
const modulos = [mod('a', ['clientes', 'notas']), mod('b', ['lojas']), mod('c', ['funcoes'])];
const pode = (permitido: string[]) => (_u: object, acao: string, chave: string) => acao === 'ler' && permitido.includes(chave);
const u = { papel: 'x' };

test('só aparecem os módulos com alguma leitura permitida; sem utilizador, nenhum', () => {
  assert.deepEqual(modulosVisiveis(u, modulos, pode(['notas', 'funcoes'])).map((m) => m.nome), ['a', 'c']);
  assert.deepEqual(modulosVisiveis(u, modulos, pode([])), []);
  assert.deepEqual(modulosVisiveis(null, modulos, pode(['lojas'])), []);
  assert.deepEqual(modulosVisiveis(u, modulos, pode(['lojas']))[0], { nome: 'b', rotulo: 'b', icone: 'caixa', descricao: '', cor: 'neutra' });
});

test('o módulo de um endereço vem do recurso; endereços fora dos módulos não pertencem a nenhum', () => {
  assert.equal(moduloDoCaminho('/r/lojas', modulos), 'b');
  assert.equal(moduloDoCaminho('/r/clientes/123?x=1', modulos), 'a');
  assert.equal(moduloDoCaminho('/r/desconhecido', modulos), null);
  assert.equal(moduloDoCaminho('/conta', modulos), null);
  assert.equal(moduloDoCaminho('/', modulos), null);
});

test('o menu do módulo só tem as telas dele e descarta grupos vazios', () => {
  const grupos = [
    { rotulo: null, itens: [{ href: '/' }, { href: '/conta' }] },
    { rotulo: 'Cadastros', itens: [{ href: '/r/clientes' }, { href: '/r/lojas' }] },
    { rotulo: 'Outros', itens: [{ href: '/r/funcoes' }] },
  ];
  assert.deepEqual(gruposDoModulo(grupos, 'a', modulos), [{ rotulo: 'Cadastros', itens: [{ href: '/r/clientes' }] }]);
  assert.deepEqual(gruposDoModulo(grupos, 'c', modulos), [{ rotulo: 'Outros', itens: [{ href: '/r/funcoes' }] }]);
  assert.deepEqual(gruposDoModulo(grupos, 'inexistente', modulos), []);
});

test('módulo ativo: link direto manda, único visível entra direto, último usado só se ainda for visível', () => {
  const vis = modulosVisiveis(u, modulos, pode(['clientes', 'lojas']));
  assert.equal(moduloAtivo(vis, { caminho: '/r/lojas', ultimo: 'a' }, modulos), 'b');
  assert.equal(moduloAtivo(vis, { caminho: '/', ultimo: 'a' }, modulos), 'a');
  assert.equal(moduloAtivo(vis, { caminho: '/', ultimo: 'c' }, modulos), null);
  assert.equal(moduloAtivo(vis, { caminho: '/r/funcoes' }, modulos), null);
  const unico = modulosVisiveis(u, modulos, pode(['lojas']));
  assert.equal(moduloAtivo(unico, { caminho: '/' }, modulos), 'b');
  assert.equal(moduloAtivo([], { caminho: '/' }, modulos), null);
});

test('módulos reais: todos têm ícone, descrição e cor; o de acesso chama-se Controle de Acesso; padrões do definirModulo', () => {
  for (const m of MODULOS) {
    assert.ok(m.icone && m.descricao && m.cor, `${m.nome} sem metadados do cartão`);
  }
  assert.equal(MODULOS.find((m) => m.nome === 'acesso')?.rotulo, 'Controle de Acesso');
  const m = definirModulo({ nome: 'x', rotulo: 'X', recursos: [] });
  assert.deepEqual([m.icone, m.descricao, m.cor], ['caixa', '', 'neutra']);
});

test('entrada direta: só com um módulo visível, na primeira tela dele; senão a grelha de cartões', () => {
  const grupos = [
    { rotulo: 'A', itens: [{ href: '/r/clientes' }, { href: '/r/notas' }] },
    { rotulo: 'B', itens: [{ href: '/r/lojas' }] },
  ];
  assert.equal(destinoDoModuloUnico(modulosVisiveis(u, modulos, pode(['notas'])), grupos, modulos), '/r/clientes');
  assert.equal(destinoDoModuloUnico(modulosVisiveis(u, modulos, pode(['lojas'])), grupos, modulos), '/r/lojas');
  assert.equal(destinoDoModuloUnico(modulosVisiveis(u, modulos, pode(['notas', 'lojas'])), grupos, modulos), null);
  assert.equal(destinoDoModuloUnico([], grupos, modulos), null);
  // um módulo visível mas sem telas no menu: sem destino
  assert.equal(destinoDoModuloUnico(modulosVisiveis(u, modulos, pode(['funcoes'])), grupos, modulos), null);
});

test('menu dentro do módulo: só as telas dele, mais «Geral» com o que não pertence a nenhum módulo (sem o início e sem repetir)', () => {
  const grupos = [
    { rotulo: null, itens: [{ href: '/' }, { href: '/r/clientes' }] },
    { rotulo: 'B', itens: [{ href: '/r/lojas' }] },
    { rotulo: 'Sistema', itens: [{ href: '/conta' }, { href: '/relatorios' }] },
    { rotulo: 'Operação', itens: [{ href: '/conta' }] },
  ];
  assert.deepEqual(menuDoModulo(grupos, 'a', modulos), [
    { rotulo: null, itens: [{ href: '/r/clientes' }] },
    { rotulo: 'Geral', itens: [{ href: '/conta' }, { href: '/relatorios' }] },
  ]);
  assert.deepEqual(menuDoModulo(grupos, 'b', modulos).map((g) => g.rotulo), ['B', 'Geral']);
  // sem telas gerais, não há grupo «Geral»
  assert.deepEqual(menuDoModulo([{ rotulo: 'B', itens: [{ href: '/r/lojas' }] }], 'b', modulos), [{ rotulo: 'B', itens: [{ href: '/r/lojas' }] }]);
});
