// T45g — regras puras do ecrã de Vencimentos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarVencimentos, resumoDeVencimentos } from '../src/modulos/campo/vencimentos-ecra.ts';

const dados = [
  { id: '1', status: 'ok', data_validade: '2027-06-01', quantidade: 4 },
  { id: '2', status: 'alerta_15d', data_validade: '2026-12-20', quantidade: 3 },
  { id: '3', status: 'vencido', data_validade: '2026-12-01', quantidade: 2 },
  { id: '4', status: 'resolvido', data_validade: '2026-11-01', quantidade: 9 },
  { id: '5', status: 'vencido', data_validade: '2026-11-20', quantidade: 1 },
];

test('vencimentos: vencidos primeiro (mais antigo antes), resolvidos no fim', () => {
  assert.deepEqual(ordenarVencimentos(dados).map((v) => v.id), ['5', '3', '2', '1', '4']);
});

test('vencimentos: resumo conta só o que está por tratar', () => {
  assert.deepEqual(resumoDeVencimentos(dados), { vencidos: 2, emAlerta: 1, unidadesEmRisco: 6 });
});

test('vencimentos: lista vazia', () => {
  assert.deepEqual(resumoDeVencimentos([]), { vencidos: 0, emAlerta: 0, unidadesEmRisco: 0 });
});
