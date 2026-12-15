// T45g — regras puras do ecrã de Preços da concorrência.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPrecosPorLoja, resumoDePrecos } from '../src/modulos/campo/precos-concorrente-ecra.ts';

const dados = [
  { id: '1', loja_id: 'L2', loja_nome: 'Talatona', marca: 'Zeta', produto_concorrente_nome: 'Leite', preco: 900 },
  { id: '2', loja_id: 'L1', loja_nome: 'Maianga', marca: 'Alfa', produto_concorrente_nome: 'Óleo', preco: 1500 },
  { id: '3', loja_id: 'L2', loja_nome: 'Talatona', marca: 'Alfa', produto_concorrente_nome: 'Arroz', nao_tem_na_loja: true },
];

test('preços: um grupo por loja, lojas e produtos por ordem alfabética', () => {
  const g = agruparPrecosPorLoja(dados);
  assert.deepEqual(g.map((x) => x.titulo), ['Maianga', 'Talatona']);
  assert.deepEqual(g[1]!.itens.map((i) => i.id), ['3', '1']);
});

test('preços: resumo separa os que a loja não tem', () => {
  assert.deepEqual(resumoDePrecos(dados), { precos: 2, lojas: 2, semNaLoja: 1 });
});
