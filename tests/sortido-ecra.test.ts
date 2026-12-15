// T29b — regras puras do ecrã de Sortido da rede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparSortido, resumoDeSortido } from '../src/modulos/campo/sortido-ecra.ts';

const dados = [
  { id: '1', rede: 'Sadadel', produto_nome: 'Zeta' },
  { id: '2', rede: 'Sadadel', produto_nome: 'Alfa' },
  { id: '3', rede: 'Sadadel', loja_id: 'L1', loja_nome: 'Talatona', produto_nome: 'Beta' },
  { id: '4', rede: 'Sadadel', produto_nome: 'Inativo', ativo: false },
];

test('sortido: agrupa por rede e por loja, sem inativos, produtos por nome', () => {
  const g = agruparSortido(dados);
  assert.deepEqual(g.map((x) => x.titulo), ['Talatona · Sadadel', 'Toda a rede Sadadel']);
  assert.deepEqual(g[1]!.itens.map((i) => i.id), ['2', '1']);
});

test('sortido: sem rede cai em «Sem rede»', () => {
  assert.equal(agruparSortido([{ id: '1', produto_nome: 'x' }])[0]!.titulo, 'Toda a rede Sem rede');
});

test('sortido: resumo conta só ativos', () => {
  assert.deepEqual(resumoDeSortido(dados), { produtos: 3, redes: 1, lojas: 1 });
});
