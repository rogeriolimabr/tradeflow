// Ações de campo (réplica de Acao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { calcularRoi } from '../src/modulos/campo/acoes.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: ROI = (receita − custo) / custo × 100; sem custo é 0', () => {
  assert.equal(calcularRoi(150, 100), 50);
  assert.equal(calcularRoi(50, 100), -50);
  assert.equal(calcularRoi(100, 0), 0);
});

test('trava: ROI vem do servidor, nunca do pedido', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', custo_real_total: 1000, receita_gerada: 2500, roi: 999 });
    assert.equal(a.roi, 150);
    assert.equal(t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { receita_gerada: 500 }).roi, -50);
  } finally { t.fechar(); }
});

test('trava: nome obrigatório, fim não anterior ao início, Kz inteiros, percentagens 0–100', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { tipo: 'trade' })).detalhes.erros.nome);
    assert.match(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes.erros.data_fim ?? '', /anterior/);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', orcamento_total: 10.5 })).detalhes.erros.orcamento_total);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', meta_cobertura: 101 })).detalhes.erros.meta_cobertura);
  } finally { t.fechar(); }
});

test('trava: promotor e cliente só leem; a supervisão grava', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'acoes_campo', { nome: 'X' })).status, 403);
    assert.equal(t.registros.listar(t.promotor1, 'acoes_campo').itens.length, 1);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'acoes_campo', a.id, { nome: 'Y' })).status, 403);
  } finally { t.fechar(); }
});
