// T58b — recurso contas_contratantes (réplica de ContaContratante): liberação só do servidor e da administração.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: a conta nasce sem liberação e o cliente não a envia nem a muda', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Olive Oil', empresa_id: t.emp1.id, liberacao_operacional: true, liberacao_por: 'x' });
    assert.equal(c.liberacao_operacional, false); assert.equal(c.liberacao_por ?? null, null);
    t.registros.atualizar(t.admin, 'contas_contratantes', c.id, { liberacao_operacional: true, nome: 'Olive Oil SA' });
    const depois = t.store.obter('contas_contratantes', c.id);
    assert.equal(depois?.nome, 'Olive Oil SA'); assert.equal(depois?.liberacao_operacional ?? false, false);
  } finally { t.fechar(); }
});

test('trava: só a administração liberta; carimba quem, quando e âmbito; não se liberta duas vezes nem conta de teste', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Mafcom', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'contas_contratantes', c.id, 'liberar')).status >= 400);
    t.registros.executarAcao(t.admin, 'contas_contratantes', c.id, 'liberar');
    const l = t.store.obter('contas_contratantes', c.id);
    assert.equal(l?.liberacao_por, 'u-admin'); assert.equal(l?.liberacao_ambito, 'OPERACAO_REAL'); assert.ok(l?.liberacao_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.admin, 'contas_contratantes', c.id, 'liberar')).status >= 400);
    const teste = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Demo', empresa_id: t.emp1.id, is_teste: true });
    assert.ok(erroDe(() => t.registros.executarAcao(t.admin, 'contas_contratantes', teste.id, 'liberar')).status >= 400);
  } finally { t.fechar(); }
});

test('trava: módulos desconhecidos do portal são recusados; conta não se arquiva', () => {
  const t = ambiente();
  try {
    const e = erroDe(() => t.registros.criar(t.admin, 'contas_contratantes', { nome: 'X', empresa_id: t.emp1.id, modulos_visiveis: 'stock,custos' }));
    assert.ok(e.detalhes?.erros.modulos_visiveis);
    const c = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'X', empresa_id: t.emp1.id, modulos_visiveis: 'stock,vendas' });
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'contas_contratantes', c.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: conta inativa não se liberta', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Parada', empresa_id: t.emp1.id, status: 'INATIVO' });
    assert.ok(erroDe(() => t.registros.executarAcao(t.admin, 'contas_contratantes', c.id, 'liberar')).status >= 400);
    assert.equal(t.store.obter('contas_contratantes', c.id)?.liberacao_operacional ?? false, false);
  } finally { t.fechar(); }
});

test('trava: o gestor só lê — não cria nem edita contas', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'contas_contratantes', { nome: 'G', empresa_id: t.emp1.id })).status >= 400);
    const c = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'A', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'contas_contratantes', c.id, { nome: 'B' })).status >= 400);
    assert.equal(t.store.obter('contas_contratantes', c.id)?.nome, 'A');
  } finally { t.fechar(); }
});
