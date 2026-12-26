// Item de stock da visita (EstoqueLojaItem do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { calcularItemEstoque } from '../src/modulos/campo/estoque-loja.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const base = { estoqueQtd: null, frente: 0, armazem: 0, stockInformado: 0, rutura: false, vendas: 0 };

test('regras puras: stock = quantidade digitada, senão frente + armazém, senão o informado; rutura e cobertura', () => {
  assert.deepEqual(calcularItemEstoque({ ...base, estoqueQtd: 12, frente: 3, armazem: 4, vendas: 4 }), { stock: 12, rutura: false, cobertura: 3 });
  assert.deepEqual(calcularItemEstoque({ ...base, frente: 3, armazem: 4, vendas: 2 }), { stock: 7, rutura: false, cobertura: 3.5 });
  assert.deepEqual(calcularItemEstoque({ ...base, stockInformado: 9 }), { stock: 9, rutura: false, cobertura: 0 });
  assert.equal(calcularItemEstoque({ ...base, estoqueQtd: 0 }).rutura, true);
  assert.equal(calcularItemEstoque({ ...base, stockInformado: 5, rutura: true }).rutura, true);
});

test('trava: stock, rutura, cobertura, ação e dia vêm do servidor; não se mexe no que fixa; não se arquiva', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const i = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: ' Kero ', produto_nome: 'Cowbell', frente_unidades: 3, armazem_unidades: 4, vendas_unidades: 2, stock_unidades: 99, dias_cobertura: 50, acao_nome: 'X' });
    assert.equal(i.ponto, 'Kero');
    assert.equal(i.stock_unidades, 7);
    assert.equal(i.dias_cobertura, 3.5);
    assert.equal(i.rutura, false);
    assert.equal(i.acao_nome, 'Natal Kero');
    assert.ok(i.data);
    const z = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Outro', estoque_qtd: 0 });
    assert.equal(z.rutura, true);
    assert.equal(t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { estoque_qtd: 10 }).stock_unidades, 10);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { ponto: 'Outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Neg', estoque_qtd: -1 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: 'nao-existe', ponto: 'Kero', produto_nome: 'X' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'estoque_loja_itens', String(i.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: dia e promotora do servidor, rutura recalculada ao corrigir', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const i = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Cowbell', estoque_qtd: 0, data: '2020-01-01' });
    assert.notEqual(i.data, '2020-01-01');
    assert.equal(i.rutura, true);
    const c = t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { estoque_qtd: 10 });
    assert.equal(c.stock_unidades, 10);
    assert.equal(c.rutura, false);
    assert.equal(t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { rutura: true }).rutura, true);
    for (const campo of ['acao_id', 'data', 'colaborador_id']) {
      assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { [campo]: campo === 'data' ? '2020-01-01' : 'outro' })).status >= 400, campo);
    }
  } finally { t.fechar(); }
});

test('trava: rutura marcada à mão e stock corrigido a zero', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const m = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Cowbell', estoque_qtd: 5, rutura: true });
    assert.equal(t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(m.id), { observacoes: 'ok' }).rutura, true);
    const i = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Leite', frente_unidades: 3, armazem_unidades: 4 });
    assert.equal(i.stock_unidades, 7);
    const z = t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { frente_unidades: 0, armazem_unidades: 0 });
    assert.equal(z.stock_unidades, 0);
    assert.equal(z.rutura, true);
  } finally { t.fechar(); }
});

test('trava: editar sem campos de stock mantém o stock informado', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const i = t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Leite', stock_unidades: 9 });
    const v = t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { vendas_unidades: 3 });
    assert.equal(v.stock_unidades, 9);
    assert.equal(v.rutura, false);
    const r = t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { rutura: true });
    assert.equal(r.stock_unidades, 9);
    assert.equal(r.rutura, true);
  } finally { t.fechar(); }
});

test('trava: a promotora é fixada pelo servidor, só vê os seus e só corrige no próprio dia', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const rui = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR' });
    const pAna = { ...t.promotor1, colaborador_id: ana.id };
    const pRui = { ...t.promotor1, id: 'u-p2', colaborador_id: rui.id };
    const semFicha = erroDe(() => t.registros.criar(t.promotor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'X', estoque_qtd: 1 }));
    assert.ok(semFicha.status >= 400);
    const i = t.registros.criar(pAna, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Cowbell', estoque_qtd: 4, colaborador_id: rui.id });
    assert.equal(i.colaborador_id, ana.id);
    assert.equal(t.registros.atualizar(pAna, 'estoque_loja_itens', String(i.id), { estoque_qtd: 6 }).stock_unidades, 6);
    assert.ok(erroDe(() => t.registros.atualizar(pRui, 'estoque_loja_itens', String(i.id), { estoque_qtd: 1 })).status >= 400);
    const antigo = t.store.obter('estoque_loja_itens', String(i.id));
    assert.ok(antigo);
    t.store.substituir('estoque_loja_itens', { ...antigo, data: '2020-01-01' });
    assert.ok(erroDe(() => t.registros.atualizar(pAna, 'estoque_loja_itens', String(i.id), { estoque_qtd: 9 })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'estoque_loja_itens', String(i.id), { estoque_qtd: 9 }).stock_unidades, 9);
  } finally { t.fechar(); }
});

