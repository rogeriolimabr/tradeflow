// T47i — regras puras do ecrã de Selos de conquista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarSelos, resumoDeSelos } from '../src/modulos/campo/selos-ecra.ts';

const dados = [
  { id: '1', estado: 'APROVADO', periodo_key: '2026-12-10', pontos: 5 },
  { id: '2', estado: 'PENDENTE', periodo_key: '2026-12-09', pontos: 10 },
  { id: '3', estado: 'RECUSADO', periodo_key: '2026-12-14', pontos: 7 },
  { id: '4', estado: 'APROVADO', periodo_key: '2026-12-12', pontos: 3 },
  { id: '5', estado: 'PENDENTE', periodo_key: '2026-12-13', pontos: 10 },
];

test('selos: por decidir primeiro, depois aprovados, recusados; dia mais recente antes', () => {
  assert.deepEqual(ordenarSelos(dados).map((s) => s.id), ['5', '2', '4', '1', '3']);
});

test('selos: só os aprovados contam pontos', () => {
  assert.deepEqual(resumoDeSelos(dados), { porDecidir: 2, aprovados: 2, recusados: 1, pontos: 8 });
});

test('selos: lista vazia', () => {
  assert.deepEqual(resumoDeSelos([]), { porDecidir: 0, aprovados: 0, recusados: 0, pontos: 0 });
});
