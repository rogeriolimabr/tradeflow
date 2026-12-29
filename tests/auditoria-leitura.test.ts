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

// Issue #541 — o semTotal prova a paragem: com mais de um lote (500) de auditoria, o total parcial fica abaixo do total real.
test('o semTotal pára no 1.º lote quando a página já está cheia (mais de 500 linhas de auditoria)', () => {
  const t = ambiente();
  try {
    const r = t.registros.criar(t.gestor1, 'crm_rotas', { nome: 'Longa Talatona', data: '2026-12-15', request_id: 'rq-longa', empresa_id: t.emp1.id });
    for (let i = 0; i < 520; i++) t.registros.atualizar(t.gestor1, 'crm_rotas', r.id, { nome: `Longa ${i} Talatona` });
    const completo = t.auditoria.listar(t.gestor1, { recurso: 'crm_rotas', por_pagina: '1' });
    const parcial = t.auditoria.listar(t.gestor1, { recurso: 'crm_rotas', por_pagina: '1' }, { semTotal: true });
    assert.ok(completo.total > 500, 'mais de um lote');
    assert.equal(parcial.itens.length, 1);
    assert.ok(parcial.total < completo.total, 'parou ao encher a página, sem varrer tudo');
    assert.equal(parcial.itens[0]?.id, completo.itens[0]?.id);
  } finally { t.fechar(); }
});

// Issue #540 — ordenar por criado_em/atualizado_em (campos de sistema) já não é ignorado em silêncio.
test('a lista ordena por criado_em (padrão -criado_em de demandas) e por atualizado_em', () => {
  const t = ambiente();
  try {
    const espera = () => { const f = Date.now() + 3; while (Date.now() < f) { /* garante milissegundos distintos */ } };
    const a = t.registros.criar(t.admin, 'empresas', { nome: 'Ordem A' });
    espera();
    const b = t.registros.criar(t.admin, 'empresas', { nome: 'Ordem B' });
    espera();
    const c = t.registros.criar(t.admin, 'empresas', { nome: 'Ordem C' });
    const ids = (ordenar: string) => t.registros.listar(t.admin, 'empresas', { ordenar }).itens.map((r) => r.id).filter((id) => [a.id, b.id, c.id].includes(id));
    assert.deepEqual(ids('-criado_em'), [c.id, b.id, a.id]);
    assert.deepEqual(ids('criado_em'), [a.id, b.id, c.id]);
    espera();
    t.registros.atualizar(t.admin, 'empresas', a.id, { nome: 'Ordem A2' });
    assert.equal(ids('-atualizado_em')[0], a.id);
  } finally { t.fechar(); }
});
