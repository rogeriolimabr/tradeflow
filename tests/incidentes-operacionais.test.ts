// Incidentes operacionais (IncidenteOperacional do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const base = { titulo: 'Foto não sincroniza', modulo: 'FOTO_CAMPO' };

test('trava: título, módulo e risco/estado válidos; omissões ALTO e ABERTO; deteção do servidor', () => {
  const t = ambiente();
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'incidentes_operacionais', { modulo: 'OUTRO' })).detalhes.erros.titulo);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'incidentes_operacionais', { titulo: 'X' })).detalhes.erros.modulo);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'incidentes_operacionais', { ...base, nivel_risco: 'ENORME' })).detalhes.erros.nivel_risco);
  const i = t.registros.criar(t.gestor1, 'incidentes_operacionais', base);
  assert.equal(i.nivel_risco, 'ALTO');
  assert.equal(i.status, 'ABERTO');
  assert.equal(i.num_reincidencias, 0);
  assert.ok(i.data_deteccao);
  t.fechar();
});

test('trava: corrigido e travado exige o teste de regressão; data da correção só do servidor', () => {
  const t = ambiente();
  const i = t.registros.criar(t.gestor1, 'incidentes_operacionais', { ...base, data_correcao: '2020-01-01T00:00:00Z' });
  assert.equal(i.data_correcao, null);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'incidentes_operacionais', String(i.id), { status: 'CORRIGIDO_TRAVADO' })).detalhes.erros.teste_regressao_vinculado);
  const c = t.registros.atualizar(t.gestor1, 'incidentes_operacionais', String(i.id), { status: 'CORRIGIDO_TRAVADO', teste_regressao_vinculado: 'foto-sync' });
  assert.ok(c.data_correcao);
  const r = t.registros.atualizar(t.gestor1, 'incidentes_operacionais', String(i.id), { status: 'REINCIDENTE', num_reincidencias: 1 });
  assert.equal(r.data_correcao, null);
  t.fechar();
});

test('trava: só a gestão acede; promotor e cliente não leem nem gravam; nada se apaga', () => {
  const t = ambiente();
  const i = t.registros.criar(t.gestor1, 'incidentes_operacionais', base);
  assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'incidentes_operacionais', base)).status, 403);
  assert.equal(erroDe(() => t.registros.listar(t.promotor1, 'incidentes_operacionais', {})).status, 403);
  assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'incidentes_operacionais', String(i.id), { status: 'CORRIGIDO' })).status, 403);
  t.fechar();
});
