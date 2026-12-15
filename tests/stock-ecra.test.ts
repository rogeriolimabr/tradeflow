// T45f — regras puras do ecrã de Stock do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contagensAConfirmar, resumoDeStock, stockPorAcao, type ContagemEcra } from '../src/modulos/campo/stock-ecra.ts';

const c = (id: string, o: Partial<ContagemEcra>): ContagemEcra => ({ id, acao_id: 'a1', acao_nome: 'Ação 1', loja_nome: 'Loja A', produto: 'Água', quantidade: 10, a_confirmar: false, data: '2026-12-10', hora: '09:00', ...o });

test('vale a última contagem de cada produto; a confirmar fora dos totais', () => {
  const r = stockPorAcao([
    c('1', { quantidade: 10 }),
    c('2', { quantidade: 4, data: '2026-12-11' }),
    c('3', { produto: 'Sumo', quantidade: 2.5, a_confirmar: true }),
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0]!.totalUnidades, 4);
  assert.equal(r[0]!.aConfirmar, 1);
});

test('uma secção por ação, por ordem de nome', () => {
  const r = stockPorAcao([c('1', { acao_id: 'b', acao_nome: 'Zeta' }), c('2', { acao_id: 'a', acao_nome: 'Alfa' })]);
  assert.deepEqual(r.map((x) => x.acao), ['Alfa', 'Zeta']);
});

test('a confirmar: mais recentes primeiro, com limite; resumo conta lojas', () => {
  const lista = [c('1', { a_confirmar: true, data: '2026-12-09' }), c('2', { a_confirmar: true, data: '2026-12-12', loja_nome: 'Loja B' }), c('3', {})];
  assert.deepEqual(contagensAConfirmar(lista).map((x) => x.id), ['2', '1']);
  assert.equal(contagensAConfirmar(lista, 1).length, 1);
  assert.deepEqual(resumoDeStock(lista), { unidades: 10, aConfirmar: 1, lojas: 2 });
});
