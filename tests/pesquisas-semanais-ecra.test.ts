// T51g — regras puras do ecrã de Pesquisas semanais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPesquisasSemanais, podeSemear, resumoDePesquisasSemanais, textoPeriodoPesquisa } from '../src/modulos/campo/pesquisas-semanais-ecra.ts';

test('pesquisas semanais: ativas primeiro, semana mais recente à frente; período em dia/mês', () => {
  const p = [
    { id: '1', semana: '2026-W49', ativo: true },
    { id: '2', semana: '2026-W50', ativo: true },
    { id: '3', semana: '2026-W51', ativo: false },
  ];
  assert.deepEqual(ordenarPesquisasSemanais(p).map((x) => x.id), ['2', '1', '3']);
  assert.deepEqual(resumoDePesquisasSemanais(p), { total: 3, ativas: 2, inativas: 1 });
  assert.equal(textoPeriodoPesquisa('2026-12-10', '2026-12-16'), '10/12 a 16/12');
  assert.equal(textoPeriodoPesquisa(null, null), 'sem período');
});

test('pesquisas semanais: semear só em pesquisa ativa sem perguntas', () => {
  const com = new Set(['1']);
  assert.equal(podeSemear({ id: '1', ativo: true }, com), false);
  assert.equal(podeSemear({ id: '2', ativo: true }, com), true);
  assert.equal(podeSemear({ id: '3', ativo: false }, com), false);
});
