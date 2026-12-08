// TRBACa — regras puras do RBAC configurável por empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  podeComMatriz, podeEditarMatriz, sugestaoInicial, validarMatriz, ficaSemGestorDeFuncoes, diferencaMatriz, CAPACIDADE_GERIR_FUNCOES,
} from '../src/nucleo/rbac.ts';
import { permissoesDoPapel } from '../src/nucleo/registro.ts';

const catalogo = { clientes: ['ler', 'criar', 'editar'], [CAPACIDADE_GERIR_FUNCOES]: ['ler', 'editar'] };
const matriz = {
  chefe: { clientes: ['ler', 'criar', 'editar'], [CAPACIDADE_GERIR_FUNCOES]: ['ler', 'editar'] },
  leitor: { clientes: ['ler'] },
};
const u = (papel: string, extra = {}) => ({ papel, empresa_id: 'e1', ativo: true, ...extra });

test('trava: decisão só pela matriz da empresa; função desconhecida, sem empresa ou inativo = recusado', () => {
  assert.equal(podeComMatriz(u('leitor'), 'ler', 'clientes', matriz), true);
  assert.equal(podeComMatriz(u('leitor'), 'criar', 'clientes', matriz), false);
  assert.equal(podeComMatriz(u('leitor'), 'ler', 'outro', matriz), false);
  assert.equal(podeComMatriz(u('inventada'), 'ler', 'clientes', matriz), false);
  assert.equal(podeComMatriz(u('chefe', { empresa_id: null }), 'ler', 'clientes', matriz), false);
  assert.equal(podeComMatriz(u('chefe', { ativo: false }), 'ler', 'clientes', matriz), false);
  assert.equal(podeComMatriz(null, 'ler', 'clientes', matriz), false);
});

test('trava: nomes como "constructor" ou "__proto__" não herdam permissões', () => {
  assert.equal(podeComMatriz(u('constructor'), 'ler', 'clientes', matriz), false);
  assert.equal(podeComMatriz(u('chefe'), 'ler', 'constructor', matriz), false);
});

test('trava: superusuário passa sempre, mas ninguém exclui senão ele', () => {
  assert.equal(podeComMatriz({ papel: 'admin', ativo: true }, 'criar', 'qualquer', {}), true);
  assert.equal(podeComMatriz(u('chefe'), 'excluir', 'clientes', { chefe: { clientes: ['excluir'] } }), false);
});

test('só edita a matriz quem a própria matriz autoriza (ou o superusuário)', () => {
  assert.equal(podeEditarMatriz(u('chefe'), matriz), true);
  assert.equal(podeEditarMatriz(u('leitor'), matriz), false);
  assert.equal(podeEditarMatriz({ papel: 'admin', ativo: true }, matriz), true);
});

test('validarMatriz: recusa chave inválida, "admin", recurso/ação inexistentes e formatos errados', () => {
  assert.deepEqual(validarMatriz(matriz, catalogo), []);
  assert.equal(validarMatriz([], catalogo).length, 1);
  assert.equal(validarMatriz({ Gestor: {} }, catalogo).length, 1);
  assert.equal(validarMatriz({ admin: {} }, catalogo).length, 1);
  assert.equal(validarMatriz({ x1: { fantasma: ['ler'] } }, catalogo).length, 1);
  assert.equal(validarMatriz({ x1: { clientes: ['apagar'] } }, catalogo).length, 1);
  assert.equal(validarMatriz({ x1: { clientes: 'ler' } }, catalogo).length, 1);
  assert.equal(validarMatriz({ x1: 'ler' }, catalogo).length, 1);
  const muitas = Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`fn${i}`, {}]));
  assert.ok(validarMatriz(muitas, catalogo).some((e) => e.includes('50')));
});

test('trava: a empresa não pode ficar sem quem edite funções', () => {
  assert.equal(ficaSemGestorDeFuncoes(matriz), false);
  assert.equal(ficaSemGestorDeFuncoes({ chefe: { [CAPACIDADE_GERIR_FUNCOES]: ['ler'] }, leitor: { clientes: ['ler'] } }), true);
  assert.equal(ficaSemGestorDeFuncoes({}), true);
});

test('sugestaoInicial copia sem partilhar referências; vem das matrizes reais dos módulos', () => {
  const base = { gestor: permissoesDoPapel('gestor') };
  const copia = sugestaoInicial(base);
  assert.deepEqual(copia.gestor, Object.fromEntries(Object.entries(base.gestor).map(([k, v]) => [k, [...v]])));
  const algumaChave = Object.keys(copia.gestor ?? {})[0] as string;
  (copia.gestor as Record<string, string[]>)[algumaChave]?.push('nova');
  assert.ok(!(base.gestor[algumaChave] ?? []).includes('nova'));
});

test('diferencaMatriz: lista o que foi dado e tirado, por função e chave, em ordem estável', () => {
  const depois = { chefe: { clientes: ['ler', 'criar'], [CAPACIDADE_GERIR_FUNCOES]: ['ler', 'editar'] }, leitor: { clientes: ['ler', 'editar'] }, nova: { clientes: ['ler'] } };
  assert.deepEqual(diferencaMatriz(matriz, depois), [
    { funcao: 'chefe', chave: 'clientes', adicionadas: [], removidas: ['editar'] },
    { funcao: 'leitor', chave: 'clientes', adicionadas: ['editar'], removidas: [] },
    { funcao: 'nova', chave: 'clientes', adicionadas: ['ler'], removidas: [] },
  ]);
  assert.deepEqual(diferencaMatriz(matriz, matriz), []);
});
