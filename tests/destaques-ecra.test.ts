// T47h — regras puras do ecrã de Destaques e selos do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarDestaques, ordenarSelos, resumoDeDestaques, resumoDeSelos } from '../src/modulos/campo/destaques-ecra.ts';

test('destaques: dia mais recente primeiro e, no mesmo dia, a promotora antes da loja', () => {
  const o = ordenarDestaques([
    { id: '1', dia: '2026-12-14', tipo: 'PROMOTORA' },
    { id: '2', dia: '2026-12-15', tipo: 'LOJA' },
    { id: '3', dia: '2026-12-15', tipo: 'PROMOTORA' },
  ]);
  assert.deepEqual(o.map((d) => d.id), ['3', '2', '1']);
});

test('destaques: resumo conta promotoras e lojas e soma só os pontos das promotoras', () => {
  assert.deepEqual(resumoDeDestaques([
    { id: '1', tipo: 'PROMOTORA', pontos: 10 }, { id: '2', tipo: 'PROMOTORA', pontos: 5 }, { id: '3', tipo: 'LOJA', pontos: 10 }, { id: '4', tipo: 'PROMOTORA', pontos: null },
  ]), { promotoras: 3, lojas: 1, pontos: 15 });
});

test('selos: por decidir primeiro e resumo por estado', () => {
  const selos = [
    { id: '1', estado: 'APROVADO', periodo_key: '2026-12-15' },
    { id: '2', estado: 'PENDENTE', periodo_key: '2026-12-10' },
    { id: '3', estado: 'RECUSADO', periodo_key: '2026-12-14' },
  ];
  assert.deepEqual(ordenarSelos(selos).map((s) => s.id), ['2', '1', '3']);
  assert.deepEqual(resumoDeSelos(selos), { porDecidir: 1, aprovados: 1, recusados: 1 });
});
