// T42p — regras puras do ecrã de Presenças nas ações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { intervaloDaVisita, ordenarPresencas, resumoDePresencas } from '../src/modulos/campo/presencas-ecra.ts';

test('presenças: por aprovar e em visita primeiro, depois o dia mais recente', () => {
  const o = ordenarPresencas([
    { id: '1', status: 'CONCLUIDO', data: '2026-12-14' },
    { id: '2', status: 'CHECKIN', data: '2026-12-13' },
    { id: '3', status: 'PENDENTE_APROVACAO', data: '2026-12-10' },
    { id: '4', status: 'CONCLUIDO', data: '2026-12-15' },
  ]);
  assert.deepEqual(o.map((p) => p.id), ['3', '2', '4', '1']);
});

test('presenças: resumo conta visitas abertas, por aprovar, pendências e fotos pendentes', () => {
  assert.deepEqual(resumoDePresencas([
    { id: '1', status: 'CHECKIN', foto_checkin_pendente: true },
    { id: '2', status: 'PENDENTE_APROVACAO', checkout_com_pendencias: true },
    { id: '3', status: 'CONCLUIDO' },
  ]), { emVisita: 1, porAprovar: 1, comPendencias: 1, fotoPendente: 1 });
});

test('presenças: intervalo da visita — fechada, em curso e sem check-in', () => {
  assert.equal(intervaloDaVisita({ checkin_em: '2026-12-15T09:05:00.000Z', checkout_em: '2026-12-15T17:30:00.000Z' }), '09:05 → 17:30');
  assert.equal(intervaloDaVisita({ checkin_em: '2026-12-15T09:05:00.000Z' }), '09:05 → em curso');
  assert.equal(intervaloDaVisita({}), '—');
});
