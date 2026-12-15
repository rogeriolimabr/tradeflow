// T50n — regras puras do ecrã da configuração do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparDefinicoes, ordenarLogConfiguracao, valorDaDefinicao } from '../src/modulos/campo/configuracao-ecra.ts';

test('configuração: valor legível', () => {
  assert.equal(valorDaDefinicao({ id: '1', tipo: 'boolean', valor: 'true' }), 'Ativo');
  assert.equal(valorDaDefinicao({ id: '2', tipo: 'boolean', valor: 'false' }), 'Inativo');
  assert.equal(valorDaDefinicao({ id: '3', tipo: 'number', valor: ' 15 ' }), '15');
});

test('configuração: grupos por ordem, Geral no fim, chaves ordenadas', () => {
  const g = agruparDefinicoes([
    { id: '1', chave: 'b', grupo: 'Ponto' }, { id: '2', chave: 'x' }, { id: '3', chave: 'a', grupo: 'Ponto' }, { id: '4', chave: 'k', grupo: 'Fotos' },
  ]);
  assert.deepEqual(g.map((x) => x.grupo), ['Fotos', 'Ponto', 'Geral']);
  assert.deepEqual(g[1]!.itens.map((i) => i.id), ['3', '1']);
});

test('configuração: log do mais recente para o mais antigo', () => {
  assert.deepEqual(ordenarLogConfiguracao([{ id: '1', data_hora: '2026-12-01' }, { id: '2', data_hora: '2026-12-03' }]).map((e) => e.id), ['2', '1']);
});
