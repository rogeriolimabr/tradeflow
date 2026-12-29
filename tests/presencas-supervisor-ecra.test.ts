// T42ab — regras puras do ecrã da Presença da supervisão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diaAberto, ordenarPresencasSupervisor, pendenciasDaPresenca, periodoDaPresenca, resumoDePresencasSupervisor } from '../src/modulos/campo/presencas-supervisor-ecra.ts';

const dados = [
  { id: '1', data: '2026-12-28', colaborador_nome: 'Ana', checkin_hora: '08:00', checkout_hora: '17:00' },
  { id: '2', data: '2026-12-29', colaborador_nome: 'Bia', checkin_hora: '08:10', checkout_hora: '16:40', pendencias_json: '["Repor Maianga"]' },
  { id: '3', data: '2026-12-29', colaborador_nome: 'Carla', checkin_hora: '08:30' },
];

test('presença da supervisão: dia recente primeiro e abertos antes dos fechados', () => {
  assert.deepEqual(ordenarPresencasSupervisor(dados).map((p) => p.id), ['3', '2', '1']);
});

test('presença da supervisão: aberto só com entrada e sem saída', () => {
  assert.equal(diaAberto(dados[2]!), true);
  assert.equal(diaAberto(dados[0]!), false);
  assert.equal(diaAberto({}), false);
});

test('presença da supervisão: pendências só de JSON válido com textos', () => {
  assert.deepEqual(pendenciasDaPresenca(dados[1]!), ['Repor Maianga']);
  assert.deepEqual(pendenciasDaPresenca({ pendencias_json: 'não é json' }), []);
  assert.deepEqual(pendenciasDaPresenca({ pendencias_json: '{"a":1}' }), []);
  assert.deepEqual(pendenciasDaPresenca({ pendencias_json: '["", 3, "ok"]' }), ['ok']);
});

test('presença da supervisão: resumo e período', () => {
  assert.deepEqual(resumoDePresencasSupervisor(dados), { abertas: 1, fechadas: 2, comPendencias: 1 });
  assert.equal(periodoDaPresenca(dados[0]!), '08:00–17:00');
  assert.equal(periodoDaPresenca(dados[2]!), '08:30–em curso');
  assert.equal(periodoDaPresenca({}), '—');
});
