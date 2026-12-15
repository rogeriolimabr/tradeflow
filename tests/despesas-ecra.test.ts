// T47i — regras puras do ecrã de Despesas das ações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { despesasPorAcao, totaisDeDespesas } from '../src/modulos/campo/despesas-ecra.ts';

const dados = [
  { id: '1', acao_id: 'x', valor_planejado: 1000, valor_realizado: 1500, data: '2026-12-01' },
  { id: '2', acao_id: 'x', valor_planejado: 500, valor_realizado: 0, data: '2026-12-05' },
  { id: '3', acao_id: 'y', valor_planejado: 200, valor_realizado: 4000, data: '2026-12-02' },
];

test('despesas: totais em Kz inteiros e diferença', () => {
  assert.deepEqual(totaisDeDespesas(dados), { planeado: 1700, realizado: 5500, diferenca: 3800 });
  assert.deepEqual(totaisDeDespesas([{ id: 'z', valor_planejado: -5, valor_realizado: 2.9 }]), { planeado: 0, realizado: 2, diferenca: 2 });
});

test('despesas: por ação, a que mais gastou primeiro, itens recentes antes', () => {
  const r = despesasPorAcao(dados, (id) => (id === 'x' ? 'Ação X' : null));
  assert.deepEqual(r.map((a) => [a.nome, a.realizado]), [['y', 4000], ['Ação X', 1500]]);
  assert.deepEqual(r[1]!.itens.map((d) => d.id), ['2', '1']);
});

test('despesas: lista vazia', () => {
  assert.deepEqual(totaisDeDespesas([]), { planeado: 0, realizado: 0, diferenca: 0 });
  assert.deepEqual(despesasPorAcao([]), []);
});
