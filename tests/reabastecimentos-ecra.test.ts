// T45g — regras puras do ecrã de Reabastecimentos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conquistaPorConfirmar, ordenarReabastecimentos, resumoDeReabastecimentos } from '../src/modulos/campo/reabastecimentos-ecra.ts';

const dados = [
  { id: '1', data: '2026-12-14', hora: '09:00', tipo_operacao: 'REABASTECIMENTO', quantidade_reposta: 5 },
  { id: '2', data: '2026-12-13', hora: '10:00', tipo_operacao: 'CONQUISTA_ESPACO', quantidade_reposta: 2 },
  { id: '3', data: '2026-12-14', hora: '15:00', tipo_operacao: 'REABASTECIMENTO', quantidade_reposta: 1 },
  { id: '4', data: '2026-12-12', hora: '08:00', tipo_operacao: 'CONQUISTA_ESPACO', quantidade_reposta: 3, conquista_confirmada: true },
];

test('reabastecimentos: só a conquista sem decisão fica por confirmar', () => {
  assert.equal(conquistaPorConfirmar(dados[1]!), true);
  assert.equal(conquistaPorConfirmar(dados[3]!), false);
  assert.equal(conquistaPorConfirmar(dados[0]!), false);
});

test('reabastecimentos: por confirmar primeiro, depois o mais recente', () => {
  assert.deepEqual(ordenarReabastecimentos(dados).map((r) => r.id), ['2', '3', '1', '4']);
});

test('reabastecimentos: resumo', () => {
  assert.deepEqual(resumoDeReabastecimentos(dados), { reposicoes: 2, conquistas: 2, porConfirmar: 1, unidades: 11 });
});
