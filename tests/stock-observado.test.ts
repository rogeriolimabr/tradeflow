// T56g — recurso kubuka_stock_observado: stock observado na visita (réplica de StockObservado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const loja = r.criar(t.gestor1, 'lojas', { empresa_id: t.emp1.id, nome: 'Loja Um' });
  const visita = r.criar(t.gestor1, 'visitas', { loja_id: loja.id, data: '2026-12-10' });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bela', telefone: '923456789' });
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const dados = (extra = {}) => ({ visita_id: visita.id, cliente_id: cliente.id, produto_id: produto.id, data: '2026-12-10', quantidade_obs: 12, ...extra });
  return { ...t, r, visita, cliente, produto, dados };
}

test('trava: SKU, nome e quem registou vêm do servidor; não altera o saldo do produto', () => {
  const t = cenario();
  try {
    const o = t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ sku: 'X', produto_nome: 'Falso', registado_por: 'outro' }));
    assert.equal(o.sku, 'FULA1L'); assert.equal(o.produto_nome, 'Óleo Fula 1L'); assert.equal(o.cliente_nome, 'Salão Bela');
    assert.equal(o.registado_por, 'u-g1');
    assert.equal(t.store.obter('produtos', t.produto.id)?.saldo_abertura_un ?? null, null);
  } finally { t.fechar(); }
});

test('trava: sem quantidade só com ruptura; visita, cliente e produto têm de existir', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ quantidade_obs: null }))).status >= 400);
    assert.equal(t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ quantidade_obs: null, ruptura: true })).ruptura, true);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ visita_id: 'nao-existe' }))).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ cliente_id: 'nao-existe' }))).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ produto_id: 'nao-existe' }))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: o mesmo request_id não duplica e visita, cliente e produto não mudam depois', () => {
  const t = cenario();
  try {
    const o = t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ request_id: 'req-1' }));
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados({ request_id: 'req-1' }))).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'kubuka_stock_observado', o.id, { cliente_id: 'outro' })).status >= 400);
    assert.equal(t.r.atualizar(t.gestor1, 'kubuka_stock_observado', o.id, { quantidade_obs: 7 }).quantidade_obs, 7);
  } finally { t.fechar(); }
});

test('trava: outra empresa não vê nem usa a observação; supervisor só lê', () => {
  const t = cenario();
  try {
    const o = t.r.criar(t.gestor1, 'kubuka_stock_observado', t.dados());
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.r.criar(gestor2, 'kubuka_stock_observado', t.dados())).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(gestor2, 'kubuka_stock_observado', o.id, { quantidade_obs: 1 })).status >= 400);
    const sup = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(sup, 'kubuka_stock_observado', t.dados())).status >= 400);
  } finally { t.fechar(); }
});
