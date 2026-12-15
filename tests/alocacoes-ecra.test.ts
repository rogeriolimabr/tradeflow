// T41k — regras puras do ecrã de Alocações às ações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { alocacoesPorAcao, ordenarAlocacoes, resumoDeAlocacoes } from '../src/modulos/campo/alocacoes-ecra.ts';

const dados = [
  { id: '1', acao_id: 'x', pessoa_nome: 'Rita', status: 'ENCERRADA', abandono: true },
  { id: '2', acao_id: 'x', pessoa_nome: 'Ana', status: 'ATIVA' },
  { id: '3', acao_id: 'y', pessoa_nome: 'Bia', status: 'RESERVA' },
  { id: '4', acao_id: 'x', pessoa_nome: 'Carla', status: 'ATIVA' },
];

test('alocações: ativas, reservas e encerradas por ordem, depois nome', () => {
  assert.deepEqual(ordenarAlocacoes(dados).map((a) => a.id), ['2', '4', '3', '1']);
});

test('alocações: resumo conta por estado e por abandono', () => {
  assert.deepEqual(resumoDeAlocacoes(dados), { ativas: 2, reservas: 1, encerradas: 1, porAbandono: 1 });
  assert.deepEqual(resumoDeAlocacoes([]), { ativas: 0, reservas: 0, encerradas: 0, porAbandono: 0 });
});

test('alocações: por ação, a que tem mais ativas primeiro', () => {
  const r = alocacoesPorAcao(dados, (id) => (id === 'x' ? 'Ação X' : null));
  assert.deepEqual(r.map((g) => [g.nome, g.ativas, g.itens.length]), [['Ação X', 2, 3], ['y', 0, 1]]);
});
