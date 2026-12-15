import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concluidasSemResultado, resumirProspecao, visitasPorExecutarPorDia, type TarefaEcra } from '../src/modulos/crm/prospecao-ecra.ts';

const t = (id: string, extra: Partial<TarefaEcra> = {}): TarefaEcra => ({ id, cliente_nome: `Salão ${id}`, status: 'PLANEADA', data: '2026-12-16', ...extra });

test('prospeção: resumo conta por estado, ignora arquivadas e faz a média só das tarefas visíveis', () => {
  const tarefas = [t('1'), t('2', { status: 'EM_ROTA' }), t('3', { status: 'CONCLUIDA', resultado: 'Gostou' }), t('4', { status: 'CONCLUIDA', resultado: '  ' }), t('5', { status: 'NAO_LOCALIZADA' }), t('6', { arquivado: true })];
  const r = resumirProspecao(tarefas, [{ id: 'a', status: 'PENDENTE' }, { id: 'b', status: 'APROVADO' }, { id: 'c', status: 'PENDENTE', arquivado: true }], [{ tarefa_id: '3', score: 80 }, { tarefa_id: '4', score: 61 }, { tarefa_id: '6', score: 5 }, { tarefa_id: 'x', score: 1 }]);
  assert.deepEqual(r, { total: 5, porExecutar: 2, concluidas: 2, semResultado: 1, naoLocalizadas: 1, aprovacoesPorDecidir: 1, scoreMedio: 71 });
  assert.equal(resumirProspecao([], [], []).scoreMedio, null);
});

test('prospeção: por executar agrupa por dia, sem data no fim, e ordena por nome', () => {
  const g = visitasPorExecutarPorDia([t('b', { data: '2026-12-17', cliente_nome: 'Zeca' }), t('c', { data: null }), t('d', { data: '2026-12-16', cliente_nome: 'Zita' }), t('e', { data: '2026-12-16', cliente_nome: 'Ana' }), t('f', { status: 'CONCLUIDA' }), t('g', { arquivado: true })]);
  assert.deepEqual(g.map((x) => x.data), ['2026-12-16', '2026-12-17', '']);
  assert.deepEqual(g[0]!.tarefas.map((x) => x.id), ['e', 'd']);
});

test('prospeção: concluídas sem resultado só lista as ativas com resultado vazio', () => {
  assert.deepEqual(concluidasSemResultado([t('1', { status: 'CONCLUIDA' }), t('2', { status: 'CONCLUIDA', resultado: 'ok' }), t('3', { status: 'CONCLUIDA', arquivado: true }), t('4')]).map((x) => x.id), ['1']);
});
