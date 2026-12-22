import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarVendaDireta, precisaEscolherEmpresa } from '../src/modulos/quero/venda-direta-ecra.ts';

const base = { cliente_id: 'c1', recebedor: '', request_id: 'VD:abc123' };

test('venda direta: monta o corpo, preço vazio fica de fora e vírgula decimal é aceite', () => {
  const r = montarVendaDireta({ ...base, linhas: [{ produto_id: 'p1', quantidade: '2,5', preco: '' }, { produto_id: 'p2', quantidade: '1', preco: '1500' }, { produto_id: '', quantidade: '', preco: '' }] });
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.corpo.itens, [{ produto_id: 'p1', quantidade: 2.5 }, { produto_id: 'p2', quantidade: 1, preco_unitario_kz: 1500 }]);
    assert.equal('recebedor' in r.corpo, false);
  }
});

test('venda direta: recusa cliente em falta, quantidade nula, produto repetido e preço decimal', () => {
  const l = (produto_id: string, quantidade: string, preco = '') => ({ produto_id, quantidade, preco });
  assert.equal(montarVendaDireta({ ...base, cliente_id: '', linhas: [l('p1', '1')] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [l('p1', '')] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [l('p1', '0')] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [l('', '2')] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [l('p1', '1'), l('p1', '2')] }).ok, false);
  assert.equal(montarVendaDireta({ ...base, linhas: [l('p1', '1', '10,5')] }).ok, false);
  const r = montarVendaDireta({ ...base, recebedor: ' Ana ', linhas: [l('p1', '1')] });
  assert.ok(r.ok && r.corpo.recebedor === 'Ana');
});

test('venda direta e devolução: só o administrador em «Todas as empresas» tem de escolher empresa', () => {
  assert.equal(precisaEscolherEmpresa(true, ''), true);
  assert.equal(precisaEscolherEmpresa(true, null), true);
  assert.equal(precisaEscolherEmpresa(true, 'emp1'), false);
  assert.equal(precisaEscolherEmpresa(false, ''), false);
});
