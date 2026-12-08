// Devolução de cliente (T52e): uma verificação por trava do Base44 (entregaOlive registar_devolucao_cliente).
import test from 'node:test';
import assert from 'node:assert/strict';
import { entreguePorProduto, planearDevolucaoCliente, abaterDevolucaoNaVenda } from '../src/modulos/quero/devolucao-cliente.ts';

const estado = (extra = {}) => ({
  pedido_status: 'ENTREGUE', venda_anulada: false,
  entregue: new Map([['p1', 10]]), ja_devolvido: new Map<string, number>(), request_ids_registados: [] as string[],
  recebedor_perfil: 'ARMAZEM', recebedor_ativo: true, ...extra,
});
const ent = (extra = {}) => ({ pedido_id: 'ped1', itens: [{ produto_id: 'p1', quantidade: 4, condicao: 'CONFORME' as const }], motivo: 'cliente recusou', recebedor_user_id: 'u1', request_id: 'r1', ...extra });
const codigo = (r: { ok: boolean }) => (r.ok ? null : (r as { ok: false; codigo: number }).codigo);

test('só entregas ENTREGUE/ENCERRADA contam como entregue', () => {
  const m = entreguePorProduto([
    { status: 'ENTREGUE', itens_entregues: [{ produto_id: 'p1', quantidade: 3 }] },
    { status: 'ENCERRADA', itens_entregues: [{ produto_id: 'p1', quantidade: 2 }] },
    { status: 'EM_CURSO', itens_entregues: [{ produto_id: 'p1', quantidade: 9 }] },
  ]);
  assert.equal(m.get('p1'), 5);
});

test('devolução conforme gera movimento e efeito financeiro', () => {
  const r = planearDevolucaoCliente(ent(), estado());
  assert.ok(r.ok);
  if (r.ok) { assert.deepEqual(r.valor.movimentos, [{ produto_id: 'p1', quantidade: 4 }]); assert.equal(r.valor.total_recebido, 4); assert.ok(r.valor.efeito_financeiro); assert.equal(r.valor.chave, 'DEVCLI:r1'); }
});

test('motivo com menos de 5 caracteres é recusado', () => {
  assert.equal(codigo(planearDevolucaoCliente(ent({ motivo: ' abc ' }), estado())), 400);
});

test('recebedor tem de ser utilizador ativo autorizado', () => {
  assert.equal(codigo(planearDevolucaoCliente(ent(), estado({ recebedor_ativo: false }))), 403);
  assert.equal(codigo(planearDevolucaoCliente(ent(), estado({ recebedor_perfil: 'CLIENTE' }))), 403);
  assert.equal(codigo(planearDevolucaoCliente(ent(), estado({ recebedor_perfil: null }))), 403);
});

test('danificada ou não conferida é recusada (quarentena sem suporte)', () => {
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [{ produto_id: 'p1', quantidade: 1, condicao: 'DANIFICADA' }] }), estado())), 422);
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [{ produto_id: 'p1', quantidade: 1, condicao: 'NAO_CONFERIDA' }] }), estado())), 422);
});

test('limite: entregue menos o que já regressou, por produto, somando linhas repetidas', () => {
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [{ produto_id: 'p1', quantidade: 11, condicao: 'CONFORME' }] }), estado())), 409);
  assert.equal(codigo(planearDevolucaoCliente(ent(), estado({ ja_devolvido: new Map([['p1', 7]]) }))), 409);
  const duas = { itens: [{ produto_id: 'p1', quantidade: 3, condicao: 'CONFORME' as const }, { produto_id: 'p1', quantidade: 3, condicao: 'CONFORME' as const }] };
  assert.ok(planearDevolucaoCliente(ent(duas), estado({ ja_devolvido: new Map([['p1', 4]]) })).ok);
  assert.equal(codigo(planearDevolucaoCliente(ent(duas), estado({ ja_devolvido: new Map([['p1', 5]]) }))), 409);
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [{ produto_id: 'p9', quantidade: 1, condicao: 'CONFORME' }] }), estado())), 409);
});

test('quantidade zero ou sem itens é recusada', () => {
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [{ produto_id: 'p1', quantidade: 0, condicao: 'CONFORME' }] }), estado())), 400);
  assert.equal(codigo(planearDevolucaoCliente(ent({ itens: [] }), estado())), 400);
});

test('reenvio com o mesmo pedido de operação não repete movimentos', () => {
  const r = planearDevolucaoCliente(ent(), estado({ request_ids_registados: ['r1'] }));
  assert.ok(r.ok);
  if (r.ok) { assert.ok(r.valor.repetida); assert.deepEqual(r.valor.movimentos, []); }
});

test('venda anulada: stock repõe mas sem efeito financeiro; pedido não entregue é recusado', () => {
  const r = planearDevolucaoCliente(ent(), estado({ venda_anulada: true }));
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.valor.efeito_financeiro, false); assert.equal(r.valor.total_recebido, 4); }
  assert.equal(codigo(planearDevolucaoCliente(ent(), estado({ pedido_status: 'APROVADO' }))), 409);
});

test('abate à venda: preço efetivo da linha, limitado ao saldo, sem venda não abate', () => {
  const base = { quantidade: 2, valor_linha: 4000, quantidade_linha: 4, venda_cancelada: false };
  assert.deepEqual(abaterDevolucaoNaVenda({ ...base, saldo_venda: 4000 }), { calculado: 2000, abatido: 2000, aviso: null });
  const limitado = abaterDevolucaoNaVenda({ ...base, saldo_venda: 500 });
  assert.equal(limitado.abatido, 500); assert.ok(limitado.aviso);
  const zero = abaterDevolucaoNaVenda({ ...base, saldo_venda: 0 });
  assert.equal(zero.abatido, 0); assert.ok(zero.aviso);
  assert.equal(abaterDevolucaoNaVenda({ ...base, saldo_venda: null }).abatido, 0);
  assert.match(String(abaterDevolucaoNaVenda({ ...base, saldo_venda: null, venda_cancelada: true }).aviso), /cancelada/);
});
