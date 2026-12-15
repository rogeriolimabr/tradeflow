// T42s — regras puras do ecrã de Autorizações de check-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarAutorizacoes, resumoDeAutorizacoes, rotuloDoTipo } from '../src/modulos/campo/autorizacoes-ecra.ts';

const dados = [
  { id: '1', status: 'APROVADO', data: '2026-12-10' },
  { id: '2', status: 'PENDENTE', data: '2026-12-14', tipo: 'SAIDA_ANTECIPADA' },
  { id: '3', status: 'PENDENTE', data: '2026-12-12' },
  { id: '4', status: 'RECUSADO', data: '2026-12-13' },
];

test('autorizações: pendentes mais antigas primeiro, depois as decididas mais recentes', () => {
  assert.deepEqual(ordenarAutorizacoes(dados).map((a) => a.id), ['3', '2', '4', '1']);
});

test('autorizações: resumo conta por estado e saídas antecipadas por decidir', () => {
  assert.deepEqual(resumoDeAutorizacoes(dados), { pendentes: 2, aprovadas: 1, recusadas: 1, saidasAntecipadas: 1 });
});

test('autorizações: rótulo do tipo', () => {
  assert.equal(rotuloDoTipo('SAIDA_ANTECIPADA'), 'Saída antecipada');
  assert.equal(rotuloDoTipo(null), 'Check-in fora do horário');
});
