// T30b — regras puras do ecrã de Incidentes operacionais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emAberto, ordenarIncidentes, resumoDeIncidentes } from '../src/modulos/campo/incidentes-ecra.ts';

test('incidentes: em aberto por risco, depois fechados', () => {
  const o = ordenarIncidentes([
    { id: '1', titulo: 'a', nivel_risco: 'CRITICO', status: 'CORRIGIDO_TRAVADO' },
    { id: '2', titulo: 'b', nivel_risco: 'BAIXO', status: 'ABERTO' },
    { id: '3', titulo: 'c', nivel_risco: 'CRITICO', status: 'REINCIDENTE', data_deteccao: '2026-12-10' },
    { id: '4', titulo: 'd', nivel_risco: 'CRITICO', status: 'ABERTO', data_deteccao: '2026-12-14' },
  ]);
  assert.deepEqual(o.map((i) => i.id), ['4', '3', '2', '1']);
});

test('incidentes: aberto e reincidente contam como em aberto', () => {
  assert.equal(emAberto({ status: 'ABERTO' }), true);
  assert.equal(emAberto({ status: 'REINCIDENTE' }), true);
  assert.equal(emAberto({ status: 'CORRIGIDO' }), false);
});

test('incidentes: resumo conta críticos só entre os abertos e reincidências pelo número', () => {
  assert.deepEqual(resumoDeIncidentes([
    { id: '1', titulo: 'a', nivel_risco: 'CRITICO', status: 'ABERTO' },
    { id: '2', titulo: 'b', nivel_risco: 'CRITICO', status: 'CORRIGIDO', num_reincidencias: 2 },
    { id: '3', titulo: 'c', nivel_risco: 'ALTO', status: 'REINCIDENTE' },
  ]), { abertos: 2, criticos: 1, reincidentes: 2 });
});
