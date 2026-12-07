// Vendas diárias (réplica de VendasDiario / registrarVendaCampoSeguro do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, admin, emp1, emp2, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: emp1.id, colaborador_id: p2.id };
  const base = { loja_id: loja.id, produto_id: produto.id, quantidade: 3, preco_unitario_kz: 1500, data: '2026-12-07' };
  return { ...t, r, admin, emp1, emp2, loja, produto, promotor1, promotor2, base, p1 };
}

test('trava: produto e quantidade > 0 obrigatórios; loja obrigatória', () => {
  const t = cenario();
  try {
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, quantidade: 0 })).detalhes.erros.quantidade ?? "", /maior que zero/);
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, produto_id: undefined })).detalhes.erros.produto_id ?? "", /Indique o produto/);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, loja_id: undefined })).detalhes.erros.loja_id);
  } finally { t.fechar(); }
});

test('trava: o total é calculado no servidor (quantidade × preço), nunca o enviado', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vendas', { ...t.base, valor_total_kz: 1 });
    assert.equal(v.valor_total_kz, 4500);
    assert.equal(v.produto_nome ?? null, null, 'com catálogo guarda-se só o id (P5)');
    assert.equal(t.r.atualizar(t.promotor1, 'vendas', v.id, { quantidade: 4 }).valor_total_kz, 6000);
  } finally { t.fechar(); }
});

test('trava: teto de 10 000 000 Kz por linha', () => {
  const t = cenario();
  try {
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, quantidade: 10001, preco_unitario_kz: 1000 })).detalhes.erros.valor_total_kz ?? "", /acima do permitido/);
    assert.equal(t.r.criar(t.promotor1, 'vendas', { ...t.base, quantidade: 10000, preco_unitario_kz: 1000 }).valor_total_kz, 10000000);
  } finally { t.fechar(); }
});

test('trava: idempotência — reenvio (client_id) e mesmo produto/loja/dia não duplicam', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'vendas', { ...t.base, client_id: 'op-1' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, client_id: 'op-1', produto_id: undefined, produto_nome: 'Outro' })));
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, client_id: 'op-2' })), 'mesmo produto, loja e dia');
  } finally { t.fechar(); }
});

test('trava: o promotor grava em seu nome e só vê as suas vendas; sem ficha não grava', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vendas', { ...t.base, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(v.colaborador_id, t.p1.id);
    assert.equal(t.r.listar(t.promotor2, 'vendas').total, 0);
    assert.equal(t.r.listar(t.promotor1, 'vendas').total, 1);
    assert.match(erroDe(() => t.r.criar({ ...t.promotor1, colaborador_id: null }, 'vendas', t.base)).detalhes.erros.colaborador_id ?? "", /ficha de colaborador/);
  } finally { t.fechar(); }
});

test('trava: promotor não muda a data; cliente só lê', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vendas', t.base);
    assert.match(erroDe(() => t.r.atualizar(t.promotor1, 'vendas', v.id, { data: '2026-12-01' })).detalhes.erros.data ?? "", /não se altera/);
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(cliente, 'vendas', { ...t.base, produto_id: undefined, produto_nome: 'X' })));
  } finally { t.fechar(); }
});

test('trava: catálogo obrigatório por empresa; exceção só do admin e com motivo', () => {
  const t = cenario();
  try {
    t.r.atualizar(t.admin, 'empresas', t.emp1.id, { vendas_catalogo_obrigatorio: true });
    const manual = { ...t.base, produto_id: undefined, produto_nome: 'Produto solto' };
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vendas', manual)).detalhes.erros.produto_id ?? "", /exige produtos do catálogo/);
    assert.ok(t.r.criar(t.promotor1, 'vendas', t.base), 'com catálogo passa');
    const adm = { ...t.admin, empresa_id: t.emp1.id };
    assert.match(erroDe(() => t.r.criar(adm, 'vendas', { ...manual, empresa_id: t.emp1.id })).detalhes.erros.motivo_excecao_admin ?? "", /motivo da exceção/);
    assert.ok(t.r.criar(adm, 'vendas', { ...manual, empresa_id: t.emp1.id, motivo_excecao_admin: 'Produto novo sem ficha' }));
  } finally { t.fechar(); }
});

test('trava: isolamento — loja de outra empresa é recusada', () => {
  const t = cenario();
  try {
    const lojaOutra = t.r.criar(t.admin, 'lojas', { nome: 'Loja Alheia', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vendas', { ...t.base, loja_id: lojaOutra.id })));
  } finally { t.fechar(); }
});
