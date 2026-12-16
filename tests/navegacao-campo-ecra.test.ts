// T50q — regras puras do ecrã de Navegação do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { itemRenomeado, ordenarItensNavegacaoCampo, resumoDeNavegacaoCampo } from '../src/modulos/campo/navegacao-campo-ecra.ts';

const itens = [
  { id: '1', nome_exibicao: 'B', grupo: 'Dia', ordem: 2, ativo: true },
  { id: '2', nome_exibicao: 'A', grupo: 'Dia', ordem: 1, ativo: false, nome_padrao: 'Antigo' },
  { id: '3', nome_exibicao: 'C', grupo: 'Dia', ordem: 0, apenas_admin: true, nome_padrao: 'C' },
  { id: '4', nome_exibicao: 'D', grupo: 'Admin', ordem: 5 },
];

test('navegação: ativos primeiro, depois grupo, ordem e nome', () => {
  assert.deepEqual(ordenarItensNavegacaoCampo(itens).map((x) => x.id), ['4', '3', '1', '2']);
});

test('navegação: renomeado só quando difere do padrão; resumo', () => {
  assert.equal(itemRenomeado(itens[1]), true);
  assert.equal(itemRenomeado(itens[2]), false);
  assert.equal(itemRenomeado(itens[3]), false);
  assert.deepEqual(resumoDeNavegacaoCampo(itens), { total: 4, ativos: 3, soGestao: 1, renomeados: 1 });
});
