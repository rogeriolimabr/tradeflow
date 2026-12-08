// T58c — serviço crm.portalConta: liga as regras do portal (portal-cliente.ts) ao recurso contas_contratantes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function preparar() {
  const t = ambiente();
  const conta = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Olive Oil', empresa_id: t.emp1.id, modulos_visiveis: 'stock,vendas', nif: '123' });
  const outra = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'Mafcom', empresa_id: t.emp1.id });
  const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id, conta_contratante_id: conta.id };
  // tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
  const portal = (u: object, p: object = {}) => (t as unknown as { crm: { portalConta: (u: object, p: object) => { conta: Record<string, unknown>; modulos: string[]; preview: boolean } } }).crm.portalConta(u, p);
  return { t, conta, outra, cliente, portal };
}

test('o cliente vê só a sua conta, sem custos nem notas internas, e só os módulos visíveis', () => {
  const { t, conta, cliente, portal } = preparar();
  try {
    const r = portal(cliente);
    assert.equal(r.conta.id, conta.id); assert.equal(r.conta.nome, 'Olive Oil');
    assert.deepEqual(r.modulos, ['stock', 'vendas']);
    assert.equal(r.conta.ocultar_custos, true); assert.equal(r.conta.notas_internas_ocultas, true);
    assert.ok(!('observacoes' in r.conta));
    assert.equal(portal(cliente, { modulo: 'stock' }).conta.id, conta.id);
    assert.equal(erroDe(() => portal(cliente, { modulo: 'pedidos' })).status, 403);
  } finally { t.fechar(); }
});

test('o cliente não pede outra conta nem pré-visualiza; sem conta ligada é recusado', () => {
  const { t, outra, cliente, portal } = preparar();
  try {
    assert.equal(erroDe(() => portal(cliente, { conta_id: outra.id })).status, 403);
    assert.equal(erroDe(() => portal(cliente, { preview: true, conta_id: outra.id })).status, 403);
    assert.equal(erroDe(() => portal({ ...cliente, conta_contratante_id: null })).status, 403);
    assert.equal(erroDe(() => portal({ ...cliente, papel: 'gestor', id: 'u-g' })).status, 403);
  } finally { t.fechar(); }
});

test('só a administração pré-visualiza; conta inativa não dá dados', () => {
  const { t, outra, conta, cliente, portal } = preparar();
  try {
    const r = portal(t.admin, { preview: true, conta_id: outra.id });
    assert.equal(r.preview, true); assert.equal(r.conta.id, outra.id);
    assert.equal(erroDe(() => portal(t.admin, { preview: true, conta_id: 'inexistente' })).status, 404);
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { status: 'INATIVO' });
    assert.equal(erroDe(() => portal(cliente, { modulo: 'stock' })).status, 403);
  } finally { t.fechar(); }
});

test('a conta do portal só se liga a um utilizador com o papel cliente', () => {
  const { t, conta } = preparar();
  try {
    const e = erroDe(() => t.registros.criar(t.admin, 'usuarios', { nome: 'G', email: 'g@x.ao', papel: 'gestor', empresa_id: t.emp1.id, conta_contratante_id: conta.id }));
    assert.ok(e.detalhes?.erros.conta_contratante_id);
    const ok = t.registros.criar(t.admin, 'usuarios', { nome: 'C', email: 'c@x.ao', papel: 'cliente', empresa_id: t.emp1.id, conta_contratante_id: conta.id });
    assert.equal(ok.conta_contratante_id, conta.id);
  } finally { t.fechar(); }
});
