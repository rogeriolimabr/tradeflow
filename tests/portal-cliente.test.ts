// Portal do cliente (T58): uma verificação por trava do Base44 (olivePortalAccess).
import test from 'node:test';
import assert from 'node:assert/strict';
import { acessoPortal, moduloPermitido, contaVisivelPortal, MODULOS_PORTAL, MODULOS_REVISAO } from '../src/modulos/crm/portal-cliente.ts';

const conta = { id: 'c1', nome: 'Cli', status: 'ATIVO', nif: '123', modulos_visiveis: ['lojas', 'stock', 'inventado'] };
const cliente = { funcao: 'CLIENTE', conta_contratante_id: 'c1' };
const admin = { funcao: 'ADMIN' };

test('cliente vê a sua conta; módulos desconhecidos são ignorados; sem lista = todos', () => {
  const a = acessoPortal(false, cliente, {}, conta);
  assert.ok(a.ok);
  assert.deepEqual(a.modulos, ['lojas', 'stock']);
  const b = acessoPortal(false, cliente, {}, { ...conta, modulos_visiveis: null });
  assert.ok(b.ok);
  assert.deepEqual(b.modulos, [...MODULOS_PORTAL]);
});

test('só perfil CLIENTE entra sem pré-visualização', () => {
  const r = acessoPortal(true, admin, {}, conta);
  assert.ok(!r.ok && r.status === 403);
});

test('cliente não pede outra conta nem modo revisão nem pré-visualização', () => {
  assert.ok(!acessoPortal(false, cliente, { conta_id: 'c2' }, conta).ok);
  assert.ok(!acessoPortal(false, cliente, { review: true }, conta).ok);
  assert.ok(!acessoPortal(false, cliente, { preview: true, conta_id: 'c1' }, conta).ok);
  assert.ok(acessoPortal(false, cliente, { conta_id: 'c1' }, conta).ok);
});

test('pré-visualização exige utilizador admin e perfil ADMIN, e conta indicada', () => {
  assert.ok(!acessoPortal(false, admin, { modo: 'preview', conta_id: 'c1' }, conta).ok);
  assert.ok(!acessoPortal(true, cliente, { modo: 'preview', conta_id: 'c1' }, conta).ok);
  const sem = acessoPortal(true, admin, { modo: 'preview' }, conta);
  assert.ok(!sem.ok && sem.motivo === 'Conta contratante obrigatória');
  const ok = acessoPortal(true, admin, { modo: 'preview', conta_id: 'c1' }, conta);
  assert.ok(ok.ok && ok.preview && !ok.review);
});

test('revisão (só admin em pré-visualização) usa só os módulos de revisão', () => {
  const r = acessoPortal(true, admin, { preview: true, review: true, conta_id: 'c1' }, conta);
  assert.ok(r.ok && r.review);
  assert.deepEqual(r.modulos, [...MODULOS_REVISAO]);
});

test('conta inexistente = 404; conta sem perfil ligado = 403', () => {
  const r = acessoPortal(false, cliente, {}, null);
  assert.ok(!r.ok && r.status === 404);
  assert.ok(!acessoPortal(false, { funcao: 'CLIENTE' }, {}, conta).ok);
});

test('ambiente do pedido e do perfil têm de coincidir com o da conta', () => {
  assert.ok(!acessoPortal(false, cliente, { is_teste: true }, conta).ok);
  assert.ok(!acessoPortal(false, { ...cliente, is_teste: true }, {}, conta).ok);
  const t = acessoPortal(false, { ...cliente, is_teste: true }, { is_teste: true }, { ...conta, is_teste: true });
  assert.ok(t.ok && t.teste);
});

test('conta inativa e módulo fora da lista da conta são recusados', () => {
  const a = acessoPortal(false, cliente, {}, conta);
  assert.ok(a.ok);
  assert.ok(moduloPermitido(a, 'ATIVO', 'lojas').ok);
  assert.ok(!moduloPermitido(a, 'INATIVO', 'lojas').ok);
  assert.ok(!moduloPermitido(a, 'ATIVO', 'pedidos').ok);
  assert.ok(!moduloPermitido(a, 'ATIVO', 'inventado').ok);
});

test('ficha da conta: só campos públicos, custos e margens sempre ocultos, sem ações nem exportação', () => {
  const a = acessoPortal(false, cliente, {}, conta);
  assert.ok(a.ok);
  const v = contaVisivelPortal(a, { ...conta, ocultar_valores: true, margem: 9 } as never);
  assert.equal(v.ocultar_custos, true);
  assert.equal(v.ocultar_margens, true);
  assert.equal(v.ocultar_valores, true);
  assert.equal(v.permitir_acoes, false);
  assert.equal(v.permitir_exportar, false);
  assert.equal('margem' in v, false);
});

test('T58d: a query do HTTP vira pedido tipado (preview/review só com "true", chaves desconhecidas ignoradas)', async () => {
  const { pedidoDoPortal } = await import('../src/modulos/crm/portal-cliente.ts');
  assert.deepEqual(pedidoDoPortal({ modulo: 'stock', preview: 'true', conta_id: 'c9', review: 'false', x: 'y' }), { modulo: 'stock', conta_id: 'c9', preview: true });
  assert.deepEqual(pedidoDoPortal({}), {});
  assert.deepEqual(pedidoDoPortal({ preview: '1' }), {});
});
