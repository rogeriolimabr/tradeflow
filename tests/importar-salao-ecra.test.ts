import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corpoImportacaoSalao, mensagemImportacao } from '../src/modulos/crm/importar-salao-ecra.ts';

test('importar salão: apara textos, tira vazios e leva a empresa só quando indicada', () => {
  assert.deepEqual(corpoImportacaoSalao({ nome: '  Salão Bela ', telefone: '', bairro: ' Talatona ' }), { corpo: { nome: 'Salão Bela', bairro: 'Talatona' } });
  assert.deepEqual(corpoImportacaoSalao({ telefone: '923 000 000' }, 'e1'), { corpo: { telefone: '923 000 000', empresa_id: 'e1' } });
});

test('importar salão: exige nome ou telefone e respeita os limites do servidor', () => {
  assert.deepEqual(corpoImportacaoSalao({ bairro: 'Viana', nome: '  ' }), { erro: 'Indique o nome ou o telefone do salão.' });
  assert.ok('erro' in corpoImportacaoSalao({ nome: 'x'.repeat(121) }));
  assert.ok('corpo' in corpoImportacaoSalao({ nome: 'x'.repeat(120) }));
  assert.ok('erro' in corpoImportacaoSalao({ telefone: '9', observacoes: 'y'.repeat(2001) }));
});

test('mensagem da importação distingue criado, completado e igual', () => {
  assert.match(mensagemImportacao({ acao: 'criado', cliente: { nome: 'Bela' } }), /criado como prospeto/);
  assert.match(mensagemImportacao({ acao: 'atualizado' }), /completaram os campos vazios/);
  assert.match(mensagemImportacao({ acao: 'igual', cliente: { nome: 'Bela' } }), /nada a completar/);
});
