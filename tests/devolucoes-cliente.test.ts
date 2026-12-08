// T52f — recurso quero_devolucoes_cliente (réplica de registar_devolucao_cliente): só o conforme repõe stock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Venda = { pedido: { id: string } };

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): Venda } }).quero;
  const { pedido } = quero.vendaDireta(t.gestor1, { request_id: 'req-vd-dev1', cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 4 }] });
  const recebedor = t.store.todos('usuarios')[0];
  const saldo = () => (t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ?').get(produto.id) as { saldo: number }).saldo;
  const devolver = (extra = {}) => r.criar(t.gestor1, 'quero_devolucoes_cliente', { empresa_id: t.emp1.id, pedido_id: pedido.id, produto_id: produto.id, quantidade: 1, condicao: 'CONFORME', motivo: 'Cliente devolveu', recebedor_user_id: recebedor?.id ?? t.gestor1.id, request_id: 'req-dev-0001', ...extra });
  return { ...t, produto, saldo, devolver, temRecebedor: !!recebedor };
}

test('trava: o conforme repõe stock (DEVOLUCAO), acima do entregue 409, reenvio 409, não se altera nem arquiva', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    assert.equal(t.saldo(), 6);
    const d = t.devolver();
    assert.equal(t.saldo(), 7); assert.equal(d.efeito_financeiro, true);
    assert.equal(erroDe(() => t.devolver()).status, 409);
    assert.equal(erroDe(() => t.devolver({ request_id: 'req-dev-0002', quantidade: 4 })).status, 409);
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, 'quero_devolucoes_cliente', d.id, { motivo: 'outro motivo' })).status, 409);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'quero_devolucoes_cliente', d.id)).status, 422);
    assert.equal(t.saldo(), 7);
  } finally { t.fechar(); }
});

test('trava: danificada recusada (422), motivo curto 400, promotor 403', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    assert.equal(erroDe(() => t.devolver({ condicao: 'DANIFICADA' })).status, 422);
    assert.equal(erroDe(() => t.devolver({ motivo: 'x' })).status, 400);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'quero_devolucoes_cliente', { empresa_id: t.emp1.id })).status, 403);
    assert.equal(t.saldo(), 6);
  } finally { t.fechar(); }
});

test('abate à venda: devolução recebida cria evento DEVOLUCAO_RECEBIDA ao preço da linha e reduz o valor líquido', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    const venda = () => t.store.todos('quero_vendas')[0] ?? { valor_liquido: -1 };
    assert.equal(Number(venda().valor_liquido), 6000);
    const d = t.devolver();
    assert.equal(Number(d.valor_abatido), 1500);
    const eventos = t.store.todos('quero_eventos_venda').filter((e) => e.tipo === 'DEVOLUCAO_RECEBIDA');
    assert.equal(eventos.length, 1); assert.equal(Number(eventos[0]?.valor), -1500);
    assert.equal(Number(venda().valor_liquido), 4500);
    t.devolver({ request_id: 'req-dev-0002', quantidade: 3 });
    assert.equal(Number(venda().valor_liquido), 0);
  } finally { t.fechar(); }
});
