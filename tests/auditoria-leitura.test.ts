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

// Issue #537 — decisão por registo (escopo, registo apagado) e «recentes» do painel sem percorrer tudo.
test('o escopo filtra a auditoria por registo (visível, apagado) e o semTotal pára ao encher a página', () => {
  const t = ambiente();
  try {
    let n = 0;
    const nova = (nome: string) => t.registros.criar(t.gestor1, 'crm_rotas', { nome: `${nome} Talatona`, data: '2026-12-15', request_id: `rq-${n++}`, empresa_id: t.emp1.id });
    const minha = nova('Minha');
    const apagada = nova('Apagada');
    t.registros.atualizar(t.gestor1, 'crm_rotas', minha.id, { nome: 'Minha 2' });
    t.registros.atualizar(t.gestor1, 'crm_rotas', minha.id, { nome: 'Minha 3' });
    t.registros.arquivar(t.admin, 'crm_rotas', apagada.id);
    t.registros.excluir(t.admin, 'crm_rotas', apagada.id);
    const g = t.auditoria.listar(t.gestor1, { recurso: 'crm_rotas' });
    assert.ok(g.total >= 3 && g.itens.every((e) => e.registro_id === minha.id), 'só o registo que o escopo ainda deixa ver');
    assert.ok(t.auditoria.listar(t.admin, { recurso: 'crm_rotas' }).total > g.total, 'o admin vê também o apagado');
    const parcial = t.auditoria.listar(t.gestor1, { recurso: 'crm_rotas', por_pagina: '1' }, { semTotal: true });
    assert.equal(parcial.itens.length, 1);
    assert.equal(parcial.itens[0]?.registro_id, minha.id);
    assert.ok(parcial.total >= 1 && parcial.total <= g.total, 'o total é só o que se viu');
  } finally { t.fechar(); }
});
