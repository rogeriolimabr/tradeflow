// T41k — regras puras do ecrã de Escalas das ações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { escalasDoDia, horarioDaEscala, ordenarEscalas, resumoDeEscalas } from '../src/modulos/campo/escalas-ecra.ts';

const dados = [
  { id: '1', data: '2026-12-16', status: 'CONFIRMADA', pessoa_nome: 'Ana' },
  { id: '2', data: '2026-12-15', status: 'CANCELADA', pessoa_nome: 'Bia' },
  { id: '3', data: '2026-12-15', status: 'PLANEADA', pessoa_nome: 'Carla' },
  { id: '4', data: '2026-12-15', status: 'SUBSTITUIDA', pessoa_nome: 'Dina', horario_inicio: '08:00', horario_fim: '17:00' },
];

test('escalas: por dia e, no dia, planeadas primeiro', () => {
  assert.deepEqual(ordenarEscalas(dados).map((e) => e.id), ['3', '4', '2', '1']);
});

test('escalas: resumo por estado', () => {
  assert.deepEqual(resumoDeEscalas(dados), { planeadas: 1, confirmadas: 1, substituidas: 1, canceladas: 1 });
});

test('escalas: do dia sem canceladas; horário só com início e fim', () => {
  assert.deepEqual(escalasDoDia(dados, '2026-12-15').map((e) => e.id), ['3', '4']);
  assert.equal(horarioDaEscala(dados[3]!), '08:00–17:00');
  assert.equal(horarioDaEscala(dados[0]!), '—');
});
