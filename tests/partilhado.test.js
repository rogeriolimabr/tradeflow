import test from 'node:test';
import assert from 'node:assert/strict';
import { eanValido, normalizarTelefone, lerNumero, lerData, chaveBusca, nomePareceLogin } from '../src/nucleo/texto.ts';
import { lerCsv, escreverCsv } from '../src/nucleo/csv.ts';
import { validarRegistro } from '../src/nucleo/validacao.ts';
import { pode } from '../src/nucleo/permissoes.ts';
import { definirRecurso } from '../src/nucleo/definir.ts';
import { RECURSOS, MENU, IMPORTAVEIS, recursoInquilino } from '../src/nucleo/registro.ts';
import { papeisAtribuiveis } from '../src/modulos/acesso/papeis.js';

test('EAN: dígito verificador', () => {
  assert.equal(eanValido('4006381333931'), true);
  assert.equal(eanValido('4006381333932'), false);
  assert.equal(eanValido('96385074'), true);
  assert.equal(eanValido('123'), false);
});

test('telefone de Angola normalizado', () => {
  assert.equal(normalizarTelefone('923000111'), '+244 923 000 111');
  assert.equal(normalizarTelefone('00244 923 000 111'), '+244 923 000 111');
});

test('números e datas em formato local', () => {
  assert.equal(lerNumero('1.234,50'), 1234.5);
  assert.equal(lerNumero('191.143'), 191143);
  assert.equal(lerNumero('-8,8147'), -8.8147);
  assert.ok(Number.isNaN(lerNumero('abc')));
  assert.equal(lerData('31/12/2026'), '2026-12-31');
  assert.equal(lerData('31/02/2026'), null);
});

test('busca ignora acentos e maiúsculas', () => {
  assert.equal(chaveBusca('  Água de CÔCO '), 'agua de coco');
  assert.equal(nomePareceLogin('ericasaengue.sadadel'), true);
  assert.equal(nomePareceLogin('Maria Sebastião'), false);
});

test('CSV: aspas, separador e proteção contra fórmulas', () => {
  assert.deepEqual(lerCsv('﻿a;b\n"x;1";"di ""aspas"""\n'), [['a', 'b'], ['x;1', 'di "aspas"']]);
  assert.match(escreverCsv([['=SOMA(A1)']]), /'=SOMA/);
  assert.deepEqual(lerCsv('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
});

test('registo de módulos: menu agrupado, inquilino único, importáveis declarados', () => {
  assert.equal(recursoInquilino(), 'empresas');
  assert.ok(MENU.length >= 4);
  assert.ok(MENU.every((g) => g.recursos.every((r) => RECURSOS[r].modulo === g.modulo)));
  assert.ok(IMPORTAVEIS.includes('lojas') && !IMPORTAVEIS.includes('usuarios'));
});

test('definirRecurso rejeita declarações erradas logo no arranque', () => {
  assert.throws(() => definirRecurso({ nome: 'x', rotulo: 'X', singular: 'X', campoTitulo: 'nome', campos: [{ nome: 'nome', tipo: 'inexistente' }] }), /tipo desconhecido/);
  assert.throws(() => definirRecurso({ nome: 'x', rotulo: 'X', singular: 'X', campoTitulo: 'nome', campos: [{ nome: 'nome', tipo: 'texto' }], regras: { aoTudo() {} } }), /gancho desconhecido/);
  assert.throws(() => definirRecurso({ nome: 'x', rotulo: 'X', singular: 'X', campoTitulo: 'nome', campos: [{ nome: 'nome', tipo: 'texto' }], inventado: 1 }), /opção desconhecida/);
});

test('validação: obrigatórios, enums por rótulo e coordenadas em par', () => {
  const r = validarRegistro('lojas', { nome: '', status: 'Ativa', latitude: '-8,9' });
  assert.equal(r.erros.nome, 'Campo obrigatório.');
  assert.equal(r.valores.status, 'ATIVA');
  assert.ok(r.erros.longitude);
  assert.equal(validarRegistro('empresas', { nome: 'X', estado: 'SUSPENSA' }).valores.estado, undefined, 'apenasAdmin ignorado');
});

test('permissões compostas pelos módulos', () => {
  const promotor = { papel: 'promotor', empresa_id: 'e1', ativo: true };
  assert.equal(pode(promotor, 'ler', 'lojas'), true);
  assert.equal(pode(promotor, 'editar', 'lojas'), false);
  assert.equal(pode(promotor, 'ler', 'colaboradores'), false);
  assert.equal(pode({ papel: 'gestor', empresa_id: null, ativo: true }, 'ler', 'lojas'), false);
  assert.equal(pode({ papel: 'gestor', empresa_id: 'e1', ativo: true }, 'excluir', 'lojas'), false);
  assert.equal(pode({ papel: 'gestor', empresa_id: 'e1', ativo: true }, 'ler', 'auditoria'), true);
  assert.ok(!papeisAtribuiveis({ papel: 'gestor' }).includes('admin'));
});
