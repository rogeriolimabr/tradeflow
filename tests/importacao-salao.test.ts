// Importação de salões sem duplicar (T62a): uma verificação por regra do Base44.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarTelefone, normalizarTexto, encontrarDuplicado, patchParcial, decidirImportacao } from '../src/modulos/crm/importacao-salao.ts';

test('telefone: ignora símbolos e prefixo 244', () => {
  assert.equal(normalizarTelefone('+244 926 209 205'), '926209205');
  assert.equal(normalizarTelefone('926 209 205'), '926209205');
  assert.equal(normalizarTelefone(null), '');
});

test('nome: ignora caixa e espaços', () => {
  assert.equal(normalizarTexto(' Salão  DUQUESA'), normalizarTexto('salo duquesa'));
});

test('duplicado por telefone, ou por nome + bairro; só nome não basta', () => {
  const ex = [{ nome: 'Salao Duquesa', bairro: 'Maianga', telefone: '926209205' }];
  assert.ok(encontrarDuplicado(ex, { nome: 'Outro', telefone: '+244 926 209 205' }));
  assert.ok(encontrarDuplicado(ex, { nome: 'SALAO DUQUESA', bairro: 'maianga' }));
  assert.equal(encontrarDuplicado(ex, { nome: 'Salao Duquesa' }), undefined);
  assert.equal(encontrarDuplicado(ex, { nome: 'Salao Duquesa', bairro: 'Talatona' }), undefined);
  assert.equal(encontrarDuplicado([{ nome: 'X', telefone: '' }], { nome: 'Y', telefone: '' }), undefined);
});

test('patch: só campos vazios, com limites; produtos vai para potencial_comercial', () => {
  const p = patchParcial({ telefone: '111', bairro: '' }, { telefone: '222', bairro: 'Maianga', produtos: 'x'.repeat(400), instagram: '@s' });
  assert.deepEqual(Object.keys(p).sort(), ['bairro', 'instagram', 'potencial_comercial']);
  assert.equal(p.potencial_comercial?.length, 300);
});

test('decidir: sem duplicado cria; com duplicado atualiza só o que faltava', () => {
  assert.equal(decidirImportacao([], { nome: 'A', bairro: 'B' }).acao, 'criar');
  const r = decidirImportacao([{ nome: 'A', bairro: 'B' }], { nome: 'a', bairro: 'b', whatsapp: '9' });
  assert.equal(r.acao, 'atualizar');
  if (r.acao === 'atualizar') assert.deepEqual(r.patch, { whatsapp: '9' });
});
