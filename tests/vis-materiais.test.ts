// Catálogo de materiais da Visibilidade PDV (Vis_MaterialCatalogo): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(ativo = true) {
  const t = ambiente();
  if (ativo) t.registros.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  const mat = (extra: Record<string, unknown> = {}) => t.registros.criar(t.gestor1, 'vis_materiais', { codigo: 'disp-01', nome: 'Display de balcão', ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  return { ...t, mat };
}

test('cria o material com código em maiúsculas, unidade por omissão e autor do servidor', () => {
  const t = cenario();
  const m = t.mat({ criado_por_id: 'outro' });
  assert.equal(m.codigo, 'DISP-01');
  assert.equal(m.unidade, 'un.');
  assert.equal(m.stock_minimo, 0);
  assert.equal(m.ativo, true);
  assert.notEqual(m.criado_por_id, 'outro');
  assert.ok(m.criado_em);
  t.fechar();
});

test('trava: sem módulo ativo não se cadastra', () => {
  const t = cenario(false);
  assert.match(String(erroDe(() => t.mat()).detalhes.erros.codigo), /não está ativa/);
  t.fechar();
});

test('trava: código inválido, nome curto e stock mínimo fora do limite', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.mat({ codigo: 'a' })).detalhes.erros.codigo);
  assert.ok(erroDe(() => t.mat({ codigo: '-X1' })).detalhes.erros.codigo);
  assert.ok(erroDe(() => t.mat({ nome: 'ab' })).detalhes.erros.nome);
  assert.ok(erroDe(() => t.mat({ stock_minimo: -1 })).detalhes.erros.stock_minimo);
  assert.ok(erroDe(() => t.mat({ stock_minimo: 1000001 })).detalhes.erros.stock_minimo);
  assert.ok(erroDe(() => t.mat({ stock_minimo: 1.5 })).detalhes.erros.stock_minimo);
  t.fechar();
});

test('trava: código único por empresa (sem distinguir maiúsculas)', () => {
  const t = cenario();
  t.mat();
  assert.match(String(erroDe(() => t.mat({ codigo: 'DISP-01', nome: 'Outro' })).detalhes.erros.codigo), /já existe/);
  t.fechar();
});

test('trava: o código não se altera, mas desativa-se', () => {
  const t = cenario();
  const m = t.mat();
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'vis_materiais', String(m.id), { codigo: 'NOVO-1' })).detalhes.erros.codigo);
  const d = t.registros.atualizar(t.gestor1, 'vis_materiais', String(m.id), { ativo: false });
  assert.equal(d.ativo, false);
  t.fechar();
});

test('trava: o promotor não cadastra materiais', () => {
  const t = cenario();
  assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'vis_materiais', { codigo: 'X-1', nome: 'Material x' })).status, 403);
  t.fechar();
});
