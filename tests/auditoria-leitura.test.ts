// Issue #529 — a auditoria só mostra alterações de recursos que o utilizador pode ler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

test('o gestor não vê na auditoria os valores de um recurso que não pode ler', () => {
  const t = ambiente();
  try {
    const i = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_influencers', i.id, { nome: 'Ana Paula' });
    const antes = t.auditoria.listar(t.admin, { recurso: 'crm_influencers' });
    assert.ok(antes.total >= 2, 'o admin vê tudo');
    const gestor = t.auditoria.listar(t.gestor1, { recurso: 'crm_influencers' });
    assert.equal(gestor.total, 0);
    assert.equal(gestor.itens.length, 0);
    const geral = t.auditoria.listar(t.gestor1, {});
    assert.ok(!JSON.stringify(geral.itens).includes('Ana Paula'), 'sem valores de recursos não legíveis');
    assert.ok(geral.itens.every((e) => e.recurso !== 'crm_influencers'));
  } finally { t.fechar(); }
});

test('o painel não mostra ao gestor alterações de recursos que ele não lê; o total e a paginação acompanham', () => {
  const t = ambiente();
  try {
    const i = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_influencers', i.id, { nome: 'Ana Paula' });
    const g = t.auditoria.listar(t.gestor1, { por_pagina: '1', pagina: '1' });
    const todos = t.auditoria.listar(t.gestor1, {});
    assert.equal(g.total, todos.total);
    assert.equal(g.paginas, Math.max(1, Math.ceil(todos.total / 1)));
    assert.ok(todos.itens.every((e) => e.recurso !== 'crm_influencers'));
  } finally { t.fechar(); }
});
