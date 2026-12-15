// T47g — regras puras do ecrã do ranking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hojeEmLuanda, quadroRanking } from '../src/modulos/campo/ranking-ecra.ts';

const ev = (c: string, nome: string, pontos: number, data_hora: string, tipo = 'DESTAQUE') => ({ colaborador_id: c, pessoa_nome: nome, tipo, pontos, data_hora });

test('ranking do dia: soma por pessoa, ordena e numera; outros dias ficam de fora', () => {
  const q = quadroRanking([ev('a', 'Ana', 10, '2026-12-10T09:00:00Z'), ev('b', 'Rui', 30, '2026-12-10T10:00:00Z'), ev('a', 'Ana', 5, '2026-12-10T11:00:00Z'), ev('b', 'Rui', 99, '2026-12-09T10:00:00Z')], 'dia', '2026-12-10');
  assert.deepEqual(q.map((l) => [l.posicao, l.nome, l.total]), [[1, 'Rui', 30], [2, 'Ana', 15]]);
});

test('ranking do mês junta os dias do mês e nome vazio vira travessão', () => {
  const q = quadroRanking([ev('a', '', 4, '2026-12-01T09:00:00Z'), ev('a', '', 6, '2026-12-20T09:00:00Z'), ev('a', '', 100, '2026-11-30T09:00:00Z')], 'mes', '2026-12-15');
  assert.equal(q.length, 1);
  assert.equal(q[0]!.nome, '—');
  assert.equal(q[0]!.total, 10);
});

test('sem eventos não há linhas; hoje é a data de Luanda (UTC+1)', () => {
  assert.deepEqual(quadroRanking([], 'semana', '2026-12-10'), []);
  assert.equal(hojeEmLuanda(new Date('2026-12-14T23:30:00Z')), '2026-12-15');
});
