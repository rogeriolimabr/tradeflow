// T17h — regras puras do ecrã de Ações do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { acaoAtrasada, diasParaFim, execucaoLimitada, gruposDeAcoes, resumoDeAcoes, type AcaoEcra } from '../src/modulos/campo/acoes-ecra.ts';

const a = (id: string, o: Partial<AcaoEcra> = {}): AcaoEcra => ({ id, nome: id, status: 'ativa', ...o });

test('dias para o fim e ação atrasada: só ativa que passou do fim', () => {
  assert.equal(diasParaFim(a('x', { data_fim: '2026-12-15' }), '2026-12-15'), 0);
  assert.equal(diasParaFim(a('x', { data_fim: '2026-12-10' }), '2026-12-15'), -5);
  assert.equal(diasParaFim(a('x'), '2026-12-15'), null);
  assert.equal(acaoAtrasada(a('x', { data_fim: '2026-12-14' }), '2026-12-15'), true);
  assert.equal(acaoAtrasada(a('x', { data_fim: '2026-12-15' }), '2026-12-15'), false);
  assert.equal(acaoAtrasada(a('x', { status: 'concluida', data_fim: '2026-01-01' }), '2026-12-15'), false);
});

test('grupos: ordem dos estados, vazios saem, prioridade ALTA e fim mais próximo primeiro', () => {
  const g = gruposDeAcoes([
    a('c', { status: 'concluida' }),
    a('b', { prioridade: 'MEDIA', data_fim: '2026-12-20' }),
    a('a', { prioridade: 'ALTA', data_fim: '2026-12-30' }),
    a('d', { prioridade: 'MEDIA', data_fim: '2026-12-18' }),
  ]);
  assert.deepEqual(g.map((x) => x.estado), ['ativa', 'concluida']);
  assert.deepEqual(g[0]!.acoes.map((x) => x.id), ['a', 'd', 'b']);
});

test('resumo soma só as ativas; execução limitada a 0–100', () => {
  const r = resumoDeAcoes([
    a('1', { orcamento_total: 1000, custo_real_total: 400, data_fim: '2026-12-01' }),
    a('2', { orcamento_total: 500, custo_real_total: 100 }),
    a('3', { status: 'concluida', orcamento_total: 9999 }),
  ], '2026-12-15');
  assert.deepEqual(r, { ativas: 2, atrasadas: 1, orcamento: 1500, custo: 500 });
  assert.equal(execucaoLimitada(a('x', { percentagem_execucao: 140 })), 100);
  assert.equal(execucaoLimitada(a('x', { percentagem_execucao: -5 })), 0);
  assert.equal(execucaoLimitada(a('x')), 0);
});
