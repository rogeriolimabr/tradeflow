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
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', receita_gerada: 2500, roi: 999 });
    t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_realizado: 1000 });
    assert.equal(t.registros.obter(t.gestor1, 'acoes_campo', a.id).roi, 150);
    assert.equal(t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { receita_gerada: 500 }).roi, -50);
  } finally { t.fechar(); }
});

test('trava: nome obrigatório, fim não anterior ao início, Kz inteiros, percentagens 0–100', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { tipo: 'trade' })).detalhes.erros.nome);
    assert.match(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes.erros.data_fim ?? '', /anterior/);
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'B' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_planejado: 10.5 })).detalhes.erros.valor_planejado);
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
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(t.registros.listar(cliente, 'acoes_campo').itens.length, 1);
    assert.equal(erroDe(() => t.registros.criar(cliente, 'acoes_campo', { nome: 'X' })).status, 403);
    assert.equal(erroDe(() => t.registros.atualizar(cliente, 'acoes_campo', a.id, { nome: 'Y' })).status, 403);
    const supervisor = { id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    const b = t.registros.criar(supervisor, 'acoes_campo', { nome: 'Sazonal' });
    assert.equal(t.registros.atualizar(supervisor, 'acoes_campo', b.id, { nome: 'Sazonal 2' }).nome, 'Sazonal 2');
  } finally { t.fechar(); }
});

test('trava: orçamento e custo real vêm só das despesas; o pedido não os escolhe', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal', orcamento_total: 999, custo_real_total: 999 });
    assert.equal(a.orcamento_total, 0);
    assert.equal(a.custo_real_total, 0);
    const d1 = t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, categoria: 'brindes', valor_planejado: 5000, valor_realizado: 4000 });
    t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_planejado: 3000, valor_realizado: 1000 });
    let r = t.registros.obter(t.gestor1, 'acoes_campo', a.id);
    assert.equal(r.orcamento_total, 8000);
    assert.equal(r.custo_real_total, 5000);
    // gravar a ação com totais à mão não os muda
    assert.equal(t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { orcamento_total: 1 }).orcamento_total, 8000);
    // corrigir ou arquivar uma despesa refaz as contas
    t.registros.atualizar(t.gestor1, 'despesas_acao', d1.id, { valor_realizado: 2000 });
    assert.equal(t.registros.obter(t.gestor1, 'acoes_campo', a.id).custo_real_total, 3000);
    t.registros.arquivar(t.gestor1, 'despesas_acao', d1.id);
    r = t.registros.obter(t.gestor1, 'acoes_campo', a.id);
    assert.equal(r.orcamento_total, 3000);
    assert.equal(r.custo_real_total, 1000);
  } finally { t.fechar(); }
});

test('trava: despesa — ação existente e fixa, categoria «outros» e data de hoje por omissão, promotor e cliente só leem', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const b = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Páscoa' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: 'nao-existe' })).detalhes.erros.acao_id);
    const d = t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_realizado: 10 });
    assert.equal(d.categoria, 'outros');
    assert.match(String(d.data), /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'despesas_acao', d.id, { acao_id: b.id })).detalhes.erros.acao_id);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'despesas_acao', { acao_id: a.id })).status, 403);
    assert.equal(t.registros.listar(t.promotor1, 'despesas_acao').itens.length, 1);
  } finally { t.fechar(); }
});
