// Produtos e preços da concorrência (Base44: cadastrarProdutoConcorrente, gerirPrecoConcorrenteLoja).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { acharDuplicado, normalizar } from '../src/modulos/campo/concorrencia.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regra pura: EAN, nome+marca+embalagem e nome semelhante, por esta ordem', () => {
  const lista = [{ nome: 'Leite Nido', marca: 'Nido', embalagem: 'Lata', ean: '123' }];
  assert.equal(normalizar('  Ção Ágil '), 'cao agil');
  assert.deepEqual(acharDuplicado(lista, { nome: 'Outro', ean: '123' })?.semelhante, false);
  assert.equal(acharDuplicado(lista, { nome: 'LEITE nído', marca: 'nido', embalagem: 'lata' })?.semelhante, false);
  assert.equal(acharDuplicado(lista, { nome: 'Leite', marca: 'X' })?.semelhante, true);
  assert.equal(acharDuplicado(lista, { nome: 'Arroz', ean: '999' }), null);
});

test('produto: nome obrigatório, duplicado recusado, forcar_novo cria, outra empresa não conta', () => {
  const t = ambiente();
  try {
    const r = t.registros;
    assert.ok(erroDe(() => r.criar(t.gestor1, 'produtos_concorrentes', { marca: 'X' })).detalhes.erros.nome);
    r.criar(t.gestor1, 'produtos_concorrentes', { nome: 'Leite Nido', marca: 'Nido', embalagem: 'Lata', ean: '123' });
    assert.ok(erroDe(() => r.criar(t.promotor1, 'produtos_concorrentes', { nome: 'Outro', ean: '123' })).detalhes.erros.nome);
    assert.ok(erroDe(() => r.criar(t.gestor1, 'produtos_concorrentes', { nome: 'leite nido', marca: 'NIDO', embalagem: 'lata' })).detalhes.erros.nome);
    assert.match(erroDe(() => r.criar(t.gestor1, 'produtos_concorrentes', { nome: 'Leite' })).detalhes.erros.nome ?? '', /parecido/);
    assert.ok(r.criar(t.gestor1, 'produtos_concorrentes', { nome: 'Leite', forcar_novo: true }).id);
    const gestor2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(r.criar(gestor2, 'produtos_concorrentes', { nome: 'Leite Nido', ean: '123' }).id);
    // promotor cria mas não altera nem arquiva
    assert.ok(erroDe(() => r.atualizar(t.promotor1, 'produtos_concorrentes', String(r.listar(t.gestor1, 'produtos_concorrentes').itens[0]?.id), { nome: 'x' })));
  } finally { t.fechar(); }
});

function cenario() {
  const t = ambiente();
  const loja = t.registros.criar(t.gestor1, 'lojas', { nome: 'Kero Talatona' });
  const prod = t.registros.criar(t.gestor1, 'produtos_concorrentes', { nome: 'Leite Nido', marca: 'Nido', peso_volume: '400g', subcategoria: 'Concorrência Cowbell' });
  return { ...t, r: t.registros, loja, prod };
}

test('preço: primeira gravação sem histórico, cópia do produto, carimbos do servidor', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'precos_concorrente_loja', { loja_id: t.loja.id, produto_concorrente_id: t.prod.id, preco: 4500, usuario_nome: 'Falso', historico: '[1]' });
    assert.equal(a.preco, 4500);
    assert.equal(a.produto_concorrente_nome, 'Leite Nido');
    assert.equal(a.marca, 'Nido');
    assert.equal(a.usuario_nome, 'Promotor 1');
    assert.equal(a.historico, '[]');
    assert.ok(a.observado_em && a.confirmado_em);
  } finally { t.fechar(); }
});

test('preço: inválido recusado; «não tem na loja» dispensa preço; produto de fora recusado; um por loja e produto', () => {
  const t = cenario();
  try {
    const base = { loja_id: t.loja.id, produto_concorrente_id: t.prod.id };
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'precos_concorrente_loja', base)).detalhes.erros.preco);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'precos_concorrente_loja', { ...base, preco: 0 })).detalhes.erros.preco);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'precos_concorrente_loja', { ...base, produto_concorrente_id: 'nao-existe', preco: 10 })).detalhes.erros.produto_concorrente_id);
    const n = t.r.criar(t.gestor1, 'precos_concorrente_loja', { ...base, nao_tem_na_loja: true });
    assert.equal(n.preco, null);
    assert.equal(n.nao_tem_na_loja, true);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'precos_concorrente_loja', { ...base, preco: 10 })));
    const gestor2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.r.criar(gestor2, 'precos_concorrente_loja', { ...base, preco: 10 })).detalhes.erros.produto_concorrente_id);
  } finally { t.fechar(); }
});

test('preço: alterar acrescenta histórico com motivo (outro por omissão); confirmar só renova a data', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.gestor1, 'precos_concorrente_loja', { loja_id: t.loja.id, produto_concorrente_id: t.prod.id, preco: 4500 });
    const b = t.r.atualizar(t.promotor1, 'precos_concorrente_loja', a.id, { preco: 4800, motivo_alteracao: 'promocao', loja_id: 'outra' });
    assert.equal(b.loja_id, t.loja.id);
    const h = JSON.parse(String(b.historico));
    assert.equal(h.length, 1);
    assert.deepEqual([h[0].preco_anterior, h[0].preco_novo, h[0].motivo, h[0].autor_nome], [4500, 4800, 'promocao', 'Promotor 1']);
    const c = t.r.atualizar(t.promotor1, 'precos_concorrente_loja', a.id, { nao_tem_na_loja: true });
    const h2 = JSON.parse(String(c.historico));
    assert.equal(h2.length, 2);
    assert.deepEqual([h2[1].motivo, h2[1].nao_tem_novo, h2[1].preco_novo], ['outro', true, null]);
    const d = t.r.atualizar(t.promotor1, 'precos_concorrente_loja', a.id, { confirmar: true, preco: 1 });
    assert.equal(d.nao_tem_na_loja, true);
    assert.equal(JSON.parse(String(d.historico)).length, 2);
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'precos_concorrente_loja', a.id, { preco: 5, motivo_alteracao: 'xyz' })));
  } finally { t.fechar(); }
});

test('preço: cliente só lê; promotor não arquiva', () => {
  const t = cenario();
  try {
    const cliente = { id: 'u-c', nome: 'Cli', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(cliente, 'precos_concorrente_loja', { loja_id: t.loja.id, produto_concorrente_id: t.prod.id, preco: 10 })));
    assert.ok(erroDe(() => t.r.criar(cliente, 'produtos_concorrentes', { nome: 'Z' })));
  } finally { t.fechar(); }
});
