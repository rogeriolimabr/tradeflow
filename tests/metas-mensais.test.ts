// Metas mensais (réplica de MetaFinanceira/MetaMensuais do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { mesAnterior, progressoMeta, sugerirMetas } from '../src/modulos/organizacao/recursos/metas-mensais.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: só a gestão vê e altera metas (promotor, supervisor e cliente sem acesso)', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', meta_faturamento: 1000 });
    const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    const supervisor = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    for (const u of [t.promotor1, cliente, supervisor]) {
      assert.equal(erroDe(() => t.registros.listar(u, 'metas_mensais', {})).status, 403);
      assert.equal(erroDe(() => t.registros.criar(u, 'metas_mensais', { mes: '2026-11' })).status, 403);
    }
  } finally { t.fechar(); }
});

test('trava: o mês é AAAA-MM válido', () => {
  const t = ambiente();
  try {
    for (const mes of ['2026-13', '2026-1', '12/2026', 'dezembro']) {
      assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes })).detalhes.erros.mes, mes);
    }
    assert.equal(t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12' }).mes, '2026-12');
  } finally { t.fechar(); }
});

test('trava: uma meta geral por mês e uma por cliente e mês', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12' })).status >= 400);
    t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-11' });
    const c = t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', cliente_id: t.emp1.id });
    assert.equal(c.cliente_nome, 'Empresa Um');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', cliente_id: t.emp1.id })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: valores não negativos e inteiros (Kz sem decimais)', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', meta_faturamento: -5 })).detalhes.erros.meta_faturamento);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', meta_checks: 1.5 })).detalhes.erros.meta_checks);
    const m = t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12' });
    assert.equal(m.meta_faturamento, 0);
  } finally { t.fechar(); }
});

test('trava: mês e cliente não mudam; o nome do cliente vem do cadastro', () => {
  const t = ambiente();
  try {
    const m = t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', cliente_id: t.emp1.id, cliente_nome: 'Falso' });
    assert.equal(m.cliente_nome, 'Empresa Um');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'metas_mensais', m.id, { mes: '2027-01' })).detalhes.erros.mes);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'metas_mensais', m.id, { cliente_id: '' })).detalhes.erros.cliente_id);
    assert.equal(t.registros.atualizar(t.gestor1, 'metas_mensais', m.id, { meta_faturamento: 500, cliente_nome: 'Outro' }).cliente_nome, 'Empresa Um');
  } finally { t.fechar(); }
});

test('trava: o gestor não define metas de outra empresa; o admin sim', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12', cliente_id: t.emp2.id })).detalhes.erros.cliente_id);
    assert.equal(t.registros.criar(t.admin, 'metas_mensais', { mes: '2026-12', cliente_id: t.emp2.id, empresa_id: t.emp1.id }).cliente_nome, 'Empresa Dois');
  } finally { t.fechar(); }
});

test('trava: empresa isolada (gestor de outra empresa não vê as metas)', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, 'metas_mensais', { mes: '2026-12' });
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.equal(t.registros.listar(gestor2, 'metas_mensais', {}).itens.length, 0);
  } finally { t.fechar(); }
});

test('regra: progresso = realizado / (faturamento ou vendas), teto 100 %, faixas 50/100', () => {
  assert.deepEqual(progressoMeta({ meta_faturamento: 1000 }, 400), { alvo: 1000, pct: 40, faixa: 'vermelho' });
  assert.equal(progressoMeta({ meta_faturamento: 1000 }, 500).faixa, 'amarelo');
  assert.deepEqual(progressoMeta({ meta_faturamento: 0, meta_vendas: 200 }, 900), { alvo: 200, pct: 100, faixa: 'verde' });
  assert.deepEqual(progressoMeta({}, 900), { alvo: 0, pct: 0, faixa: null });
});

test('regra: sugestão de metas = +10 % sobre o mês anterior (vira o ano sem erro de fuso)', () => {
  assert.equal(mesAnterior('2026-01'), '2025-12');
  assert.equal(mesAnterior('2026-12'), '2026-11');
  assert.deepEqual(sugerirMetas('2026-12', { receita: 1000, checks: 50, missoes: 5, clientesAtivos: 7 }), { mes_alvo: '2026-12', mes_referencia: '2026-11', meta_faturamento: 1100, meta_checks: 61, meta_clientes: 7 });
});
