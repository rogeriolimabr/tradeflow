// Sortido por rede e por loja (SortidoRede do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { chaveSortido, erroEscopoSortido, normalizarRede, sortidoDaLoja } from '../src/modulos/campo/sortido-rede.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: escopo, chave e prioridade da loja sobre a rede', () => {
  assert.equal(normalizarRede('  Kero  Ângulo '), 'kero angulo');
  assert.equal(erroEscopoSortido({ rede: '', lojaId: '' })?.campo, 'rede');
  assert.equal(erroEscopoSortido({ rede: 'Kero' }), null);
  assert.equal(erroEscopoSortido({ rede: '', lojaId: 'l1' }), null);
  assert.equal(chaveSortido({ rede: 'KERO', produtoId: 'p1' }), chaveSortido({ rede: 'kero ', produtoId: 'p1' }));
  assert.notEqual(chaveSortido({ rede: 'kero', produtoId: 'p1' }), chaveSortido({ lojaId: 'l1', produtoId: 'p1' }));
  const itens = [
    { rede: 'Kero', loja_id: null, produto_id: 'p1', ativo: true },
    { rede: 'Kero', loja_id: null, produto_id: 'p2', ativo: false },
    { rede: 'Kero', loja_id: 'l1', produto_id: 'p3', ativo: true },
  ];
  assert.deepEqual(sortidoDaLoja(itens, { id: 'l1', rede: 'Kero' }).map((i) => i.produto_id), ['p3']);
  assert.deepEqual(sortidoDaLoja(itens, { id: 'l2', rede: 'kero' }).map((i) => i.produto_id), ['p1']);
  assert.deepEqual(sortidoDaLoja(itens, { id: 'l9', rede: null }), []);
});

test('trava: só o administrador grava; produto e loja ativos; escopo, duplicado, campos fixos e sem arquivar', () => {
  const t = ambiente();
  try {
    const r = t.registros;
    const E = { empresa_id: t.emp1.id };
    const p1 = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
    const p2 = r.criar(t.gestor1, 'produtos', { nome: 'Arroz 1kg', sku: 'ARROZ1', preco_kz: 900, status: 'INATIVO' });
    const loja = r.criar(t.gestor1, 'lojas', { nome: 'Kero Talatona', rede: 'Kero' });
    const fechada = r.criar(t.gestor1, 'lojas', { nome: 'Kero Velha', rede: 'Kero', status: 'INATIVA' });
    assert.ok(erroDe(() => r.criar(t.gestor1, 'sortido_rede', { rede: 'Kero', produto_id: p1.id })).status >= 400);
    assert.ok(erroDe(() => r.criar(t.promotor1, 'sortido_rede', { rede: 'Kero', produto_id: p1.id })).status >= 400);
    assert.ok(erroDe(() => r.criar(t.admin, 'sortido_rede', { ...E, produto_id: p1.id })).detalhes.erros.rede);
    assert.ok(erroDe(() => r.criar(t.admin, 'sortido_rede', { ...E, rede: 'Kero', produto_id: p2.id })).detalhes.erros.produto_id);
    assert.ok(erroDe(() => r.criar(t.admin, 'sortido_rede', { ...E, loja_id: fechada.id, produto_id: p1.id })).detalhes.erros.loja_id);
    const s = r.criar(t.admin, 'sortido_rede', { ...E, rede: 'Kero', produto_id: p1.id, produto_nome: 'Falso', ean: '0' });
    assert.equal(s.produto_nome, 'Óleo Fula 1L');
    assert.equal(s.ean, '5601234567894');
    assert.equal(s.ativo, true);
    assert.ok(erroDe(() => r.criar(t.admin, 'sortido_rede', { ...E, rede: ' kero ', produto_id: p1.id })).detalhes.erros.produto_id);
    const sl = r.criar(t.admin, 'sortido_rede', { ...E, loja_id: loja.id, rede: 'Outra', produto_id: p1.id });
    assert.equal(sl.rede, 'Kero');
    assert.equal(sl.loja_nome, 'Kero Talatona');
    assert.ok(erroDe(() => r.atualizar(t.admin, 'sortido_rede', String(s.id), { produto_id: String(p2.id) })).detalhes.erros.produto_id);
    assert.ok(erroDe(() => r.atualizar(t.admin, 'sortido_rede', String(s.id), { rede: 'Outra' })).detalhes.erros.rede);
    assert.equal(r.atualizar(t.admin, 'sortido_rede', String(s.id), { ativo: false, produto_nome: 'Outro' }).produto_nome, 'Óleo Fula 1L');
    assert.equal(erroDe(() => r.arquivar(t.admin, 'sortido_rede', String(s.id))).status, 422);
  } finally { t.fechar(); }
});
