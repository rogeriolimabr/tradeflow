// T42aa — regras puras do ecrã de Presença da supervisão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { intervaloDoDia, ordenarPresencasSupervisor, pendenciasDaPresenca, resumoDePresencasSupervisor } from '../src/modulos/campo/presencas-supervisor-ecra.ts';

test('presença da supervisão: dias em curso primeiro, depois o mais recente', () => {
  const o = ordenarPresencasSupervisor([
    { id: '1', data: '2026-12-28', checkin_hora: '08:00', checkout_hora: '17:00' },
    { id: '2', data: '2026-12-27', checkin_hora: '08:00' },
    { id: '3', data: '2026-12-29', checkin_hora: '08:10', checkout_hora: '16:00' },
  ]);
  assert.deepEqual(o.map((p) => p.id), ['2', '3', '1']);
});

test('presença da supervisão: resumo e pendências (JSON inválido não conta)', () => {
  assert.deepEqual(pendenciasDaPresenca({ pendencias_json: '["a"," ","b"]' }), ['a', 'b']);
  assert.deepEqual(pendenciasDaPresenca({ pendencias_json: 'x{' }), []);
  assert.deepEqual(resumoDePresencasSupervisor([
    { id: '1', checkin_hora: '08:00' },
    { id: '2', checkin_hora: '08:00', checkout_hora: '17:00', pendencias_json: '["x"]' },
    { id: '3', checkin_hora: '08:00', checkout_hora: '17:00', pendencias_json: '[]' },
  ]), { emCurso: 1, fechados: 2, comPendencias: 1 });
});

test('presença da supervisão: intervalo do dia', () => {
  assert.equal(intervaloDoDia({ checkin_hora: '09:05', checkout_hora: '17:30' }), '09:05 → 17:30');
  assert.equal(intervaloDoDia({ checkin_hora: '09:05' }), '09:05 → em curso');
  assert.equal(intervaloDoDia({}), '—');
});
