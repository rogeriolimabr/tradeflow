import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acaoRapidaEntrega, acoesEntrega, agruparEntregas, contarEntregas, motivoEntrega, resumoRetornos } from '../src/modulos/kubuka/entregas-ecra.ts';

const entregas = [
  { id: 'a', numero: 'E-1', status: 'PLANEADA', data_prevista: '2026-12-15', motorista_id: 'm1' },
  { id: 'b', numero: 'E-2', status: 'EM_ROTA', data_prevista: '2026-12-14' },
  { id: 'c', numero: 'E-3', status: 'PLANEADA', data_prevista: '2026-12-10', motorista_id: 'm1' },
  { id: 'd', numero: 'E-4', status: 'PLANEADA', data_prevista: '2026-12-20' },
  { id: 'e', numero: 'E-5', status: 'PLANEADA' },
  { id: 'f', numero: 'E-6', status: 'ENTREGUE', data_prevista: '2026-12-01' },
  { id: 'g', numero: 'E-7', status: 'RECUSADA', data_prevista: '2026-12-05' },
  { id: 'h', numero: 'E-8', status: 'PLANEADA', data_prevista: '2026-12-15', arquivado: true },
];

test('entregas: grupos em rota, atrasadas, hoje, próximas (sem data no fim) e concluídas (mais recente primeiro)', () => {
  const g = agruparEntregas(entregas, '2026-12-15');
  assert.deepEqual(g.map((x) => x.chave), ['em_rota', 'atrasadas', 'hoje', 'proximas', 'concluidas']);
  assert.deepEqual(g[0]!.entregas.map((e) => e.id), ['b']);
  assert.deepEqual(g[1]!.entregas.map((e) => e.id), ['c']);
  assert.deepEqual(g[2]!.entregas.map((e) => e.id), ['a']);
  assert.deepEqual(g[3]!.entregas.map((e) => e.id), ['d', 'e']);
  assert.deepEqual(g[4]!.entregas.map((e) => e.id), ['g', 'f']);
});

test('entregas: grupos vazios saem e arquivadas não aparecem', () => {
  assert.deepEqual(agruparEntregas([{ id: 'x', status: 'PLANEADA', data_prevista: '2026-12-15', arquivado: true }], '2026-12-15'), []);
  assert.deepEqual(agruparEntregas([{ id: 'x', status: 'PLANEADA', data_prevista: '2026-12-15' }], '2026-12-15').map((x) => x.chave), ['hoje']);
});

test('entregas: o botão rápido é «sair» só se planeada e não arquivada', () => {
  assert.equal(acaoRapidaEntrega({ status: 'PLANEADA' }), 'sair');
  assert.equal(acaoRapidaEntrega({ status: 'EM_ROTA' }), null);
  assert.equal(acaoRapidaEntrega({ status: 'PLANEADA', arquivado: true }), null);
});

test('entregas: contagem ignora arquivadas; sem motorista só entre planeadas e em rota', () => {
  assert.deepEqual(contarEntregas(entregas), { planeadas: 4, emRota: 1, semMotorista: 3 });
});

test('retornos: por receber, com retido e unidades retidas; anuladas e arquivadas não contam', () => {
  const r = resumoRetornos([
    { id: '1', status: 'PENDENTE', quantidade_retida_un: 0 },
    { id: '2', status: 'RECEBIDA_PARCIAL', quantidade_retida_un: '3' },
    { id: '3', status: 'RECEBIDA', quantidade_retida_un: 2 },
    { id: '4', status: 'ANULADA', quantidade_retida_un: 9 },
    { id: '5', status: 'PENDENTE', arquivado: true },
  ]);
  assert.deepEqual(r, { porReceber: 2, comRetido: 2, unidadesRetidas: 5 });
});

test('entregas: ações pelo estado (planeada → sair/cancelar; em rota → entregar/recusar; fechadas e arquivadas sem ações)', () => {
  assert.deepEqual(acoesEntrega({ status: 'PLANEADA' }).map((a) => a.chave), ['sair', 'cancelar']);
  assert.deepEqual(acoesEntrega({ status: 'EM_ROTA' }).map((a) => a.chave), ['entregar', 'recusar']);
  assert.deepEqual(acoesEntrega({ status: 'ENTREGUE' }), []);
  assert.deepEqual(acoesEntrega({ status: 'PLANEADA', arquivado: true }), []);
});

test('entregas: só recusar e cancelar pedem motivo', () => {
  const pedem = [...acoesEntrega({ status: 'PLANEADA' }), ...acoesEntrega({ status: 'EM_ROTA' })].filter((a) => a.pedeMotivo).map((a) => a.chave);
  assert.deepEqual(pedem, ['cancelar', 'recusar']);
});

test('entregas: motivo sem espaços nas pontas, não vazio e até 500 caracteres', () => {
  assert.equal(motivoEntrega('  cliente ausente '), 'cliente ausente');
  assert.equal(motivoEntrega('   '), null);
  assert.equal(motivoEntrega('x'.repeat(501)), null);
  assert.equal(motivoEntrega('x'.repeat(500)), 'x'.repeat(500));
});
