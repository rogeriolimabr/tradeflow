// T60b — recurso quero_metas_comerciais (réplica de MetaComercial/metasOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: só o administrador cria e altera; gestor só lê', () => {
  const t = ambiente();
  try {
    const base = { empresa_id: t.emp1.id, user_id: 'u-v1', periodo: '2026-12', tipo: 'VALOR', valor_meta: 5000 };
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'quero_metas_comerciais', base)).status, 403);
    const m = t.registros.criar(t.admin, 'quero_metas_comerciais', base);
    assert.equal(m.status, 'RASCUNHO'); assert.equal(m.valor_meta, 5000);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'quero_metas_comerciais', m.id, { status: 'ATIVA' })).status, 403);
    assert.equal(t.registros.atualizar(t.admin, 'quero_metas_comerciais', m.id, { status: 'ATIVA' }).status, 'ATIVA');
    assert.equal(t.registros.listar(t.gestor1, 'quero_metas_comerciais', {}).itens.length, 1);
  } finally { t.fechar(); }
});

test('trava: mês AAAA-MM, tipo e responsável obrigatórios, Kz inteiro ≥ 0; ambiente fixo; não se arquiva', () => {
  const t = ambiente();
  try {
    const base = { empresa_id: t.emp1.id, user_id: 'u-v1', periodo: '2026-12', tipo: 'VALOR', valor_meta: 1000 };
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'quero_metas_comerciais', { ...base, periodo: '2026-1' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'quero_metas_comerciais', { ...base, tipo: '' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'quero_metas_comerciais', { ...base, valor_meta: -1 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'quero_metas_comerciais', { ...base, valor_meta: 1000.4 })).status >= 400);
    const m = t.registros.criar(t.admin, 'quero_metas_comerciais', { ...base, is_teste: true });
    assert.equal(m.valor_meta, 1000); assert.ok(!m.is_teste);
    assert.ok(!t.registros.atualizar(t.admin, 'quero_metas_comerciais', m.id, { is_teste: true }).is_teste);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'quero_metas_comerciais', m.id)).status, 422);
  } finally { t.fechar(); }
});
