import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contarPorEstado, moduloAtivo, modulosDoPortal, resumoConta } from '../src/modulos/crm/portal-ecra.ts';

test('portal: módulos pela ordem do servidor, sem repetidos, com rótulo e marca de dados', () => {
  const m = modulosDoPortal(['vendas', 'lojas', 'vendas', 'stock', 'novo', '']);
  assert.deepEqual(m.map((x) => x.chave), ['vendas', 'lojas', 'stock', 'novo']);
  assert.deepEqual(m.map((x) => x.rotulo), ['Vendas', 'Lojas', 'Stock', 'novo']);
  assert.deepEqual(m.map((x) => x.tem_dados), [true, true, false, false]);
});

test('portal: o módulo ativo é o pedido se visível, senão o primeiro, senão nenhum', () => {
  const m = modulosDoPortal(['vendas', 'lojas']);
  assert.equal(moduloAtivo(m, 'lojas'), 'lojas');
  assert.equal(moduloAtivo(m, 'stock'), 'vendas');
  assert.equal(moduloAtivo(m, null), 'vendas');
  assert.equal(moduloAtivo([], 'lojas'), null);
});

test('portal: contagem por estado mantém a ordem e agrupa os sem estado', () => {
  assert.deepEqual(contarPorEstado([{ status: 'ENTREGUE' }, { status: 'PLANEADA' }, { status: 'ENTREGUE' }, {}, { status: ' ' }]), [
    { estado: 'ENTREGUE', total: 2 }, { estado: 'PLANEADA', total: 1 }, { estado: 'Sem estado', total: 2 },
  ]);
});

test('portal: cabeçalho da conta com avisos de pré-visualização, teste e conta não ativa', () => {
  assert.deepEqual(resumoConta({ nome: 'Distribuidora X', status: 'ATIVA' }, false), { titulo: 'Distribuidora X', avisos: [] });
  assert.deepEqual(resumoConta({ nome: 'Y', status: 'SUSPENSA', is_teste: true }, true), { titulo: 'Y', avisos: ['Pré-visualização da administração', 'Conta de teste', 'Conta suspensa'] });
  assert.deepEqual(resumoConta(null, false), { titulo: 'Portal do cliente', avisos: [] });
});
