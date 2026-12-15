import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acaoDaRota, agruparRotas, contarRotas } from '../src/modulos/crm/rotas-ecra.ts';

const rotas = [
  { id: 'a', codigo: 'ROTA-000001', data: '2026-12-15', status_execucao: 'PLANEADA' },
  { id: 'b', codigo: 'ROTA-000002', data: '2026-12-10', status_execucao: 'INICIADA' },
  { id: 'c', codigo: 'ROTA-000003', data: '2026-12-20', status_execucao: 'PLANEADA' },
  { id: 'd', codigo: 'ROTA-000004', data: '2026-12-18', status_execucao: 'PLANEADA' },
  { id: 'e', codigo: 'ROTA-000005', data: '2026-12-12', status_execucao: 'CONCLUIDA' },
  { id: 'f', codigo: 'ROTA-000006', data: '2026-12-01', status_execucao: 'PLANEADA' },
  { id: 'g', codigo: 'ROTA-000007', data: '2026-12-15', status_execucao: 'PLANEADA', arquivado: true },
];

test('rotas: grupos em curso, hoje, próximas (mais perto primeiro) e anteriores (mais recente primeiro); arquivadas não aparecem', () => {
  const g = agruparRotas(rotas, '2026-12-15');
  assert.deepEqual(g.map((x) => x.chave), ['em_curso', 'hoje', 'proximas', 'anteriores']);
  assert.deepEqual(g[0]!.rotas.map((r) => r.id), ['b']);
  assert.deepEqual(g[1]!.rotas.map((r) => r.id), ['a']);
  assert.deepEqual(g[2]!.rotas.map((r) => r.id), ['d', 'c']);
  assert.deepEqual(g[3]!.rotas.map((r) => r.id), ['e', 'f']);
});

test('rotas: grupos vazios saem e sem rotas não há grupos', () => {
  assert.deepEqual(agruparRotas([{ id: 'x', data: '2026-12-15', status_execucao: 'PLANEADA' }], '2026-12-15').map((x) => x.chave), ['hoje']);
  assert.deepEqual(agruparRotas([], '2026-12-15'), []);
});

test('rotas: o botão é iniciar se planeada, concluir se iniciada, nada se concluída ou arquivada', () => {
  assert.equal(acaoDaRota({ status_execucao: 'PLANEADA' }), 'iniciar');
  assert.equal(acaoDaRota({ status_execucao: 'INICIADA' }), 'concluir');
  assert.equal(acaoDaRota({ status_execucao: 'CONCLUIDA' }), null);
  assert.equal(acaoDaRota({ status_execucao: 'PLANEADA', arquivado: true }), null);
});

test('rotas: contagem por execução ignora arquivadas', () => {
  assert.deepEqual(contarRotas(rotas), { PLANEADA: 4, INICIADA: 1, CONCLUIDA: 1 });
});

test('rotas: concluir pede a confirmação (#359), a mesma do recurso; iniciar executa logo', async () => {
  const { readFileSync } = await import('node:fs');
  const { confirmacaoDaAcaoRota, CONFIRMAR_CONCLUIR_ROTA } = await import('../src/modulos/crm/rotas-ecra.ts');
  assert.equal(confirmacaoDaAcaoRota('iniciar'), null);
  assert.deepEqual(confirmacaoDaAcaoRota('concluir'), CONFIRMAR_CONCLUIR_ROTA);
  const recurso = readFileSync(new URL('../src/modulos/crm/recursos/rotas.ts', import.meta.url), 'utf8');
  assert.match(recurso, /confirmar: \{ \.\.\.CONFIRMAR_CONCLUIR_ROTA \}/);
  const ecra = readFileSync(new URL('../src/components/crm/pagina-rotas.tsx', import.meta.url), 'utf8');
  assert.match(ecra, /confirmacaoDaAcaoRota\(acao\)/);
});
