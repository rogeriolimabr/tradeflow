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
    // #200: ?modo=preview procura a mesma conta que preview=true
    const m = portal(t.admin, { modo: 'preview', conta_id: outra.id });
    assert.equal(m.preview, true); assert.equal(m.conta.id, outra.id);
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

test('T58e: cliente do CRM só liga a conta existente da mesma empresa; trocar a conta só a administração', () => {
  const { t, conta, outra } = preparar();
  try {
    const cli = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Conta', telefone: '923000501', empresa_id: t.emp1.id, conta_contratante_id: conta.id });
    assert.equal(cli.conta_contratante_id, conta.id);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { conta_contratante_id: 'nao-existe' })).status >= 400);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { conta_contratante_id: outra.id })).status, 403);
    // limpar e religar também só a administração (sem contorno em dois passos)
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { conta_contratante_id: null })).status, 403);
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { conta_contratante_id: outra.id }).conta_contratante_id, outra.id);
  } finally { t.fechar(); }
});

test('T58e: portalVendas devolve só as vendas dos clientes da conta, sem dados internos; valores ocultos se a conta o pede', () => {
  const { t, conta, outra, cliente } = preparar();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const meu = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Meu', telefone: '923000502', empresa_id: t.emp1.id, conta_contratante_id: conta.id });
    const alheio = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Alheio', telefone: '923000503', empresa_id: t.emp1.id, conta_contratante_id: outra.id });
    const venda = (c: { id: string }, nome: string, n: string) => t.store.inserir('quero_vendas', { ...base, numero: n, pedido_id: t.registros.criar(t.gestor1, 'quero_pedidos', { cliente_id: c.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' }).id, cliente_id: c.id, cliente_nome: nome, vendedor_id: 'v1', data: agora, valor_reconhecido: 1000, valor_cancelado: 0, valor_liquido: 1000, status: 'CONFIRMADA', motivo_cancelamento: 'interno' });
    venda(meu, 'Salão Meu', 'V1'); venda(alheio, 'Salão Alheio', 'V2');
    // tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
    const crm = (t as unknown as { crm: { portalVendas: (u: object, p?: object) => { vendas: Record<string, unknown>[]; valores_ocultos: boolean } } }).crm;
    const vd = (r: { vendas: Record<string, unknown>[] }, i = 0) => r.vendas[i] ?? {}; // tipo-unknown: linha de venda do portal, só lida nos testes
    const r = crm.portalVendas(cliente);
    assert.equal(r.vendas.length, 1); assert.equal(vd(r).numero, 'V1'); assert.equal(vd(r).valor_liquido, 1000);
    assert.ok(!('vendedor_id' in vd(r)) && !('motivo_cancelamento' in vd(r)));
    // a administração pré-visualiza a outra conta
    assert.equal(vd(crm.portalVendas(t.admin, { preview: true, conta_id: outra.id })).numero, 'V2');
    // conta com valores ocultos
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { ocultar_valores: true });
    const o = crm.portalVendas(cliente);
    assert.equal(o.valores_ocultos, true); assert.ok(!('valor_liquido' in vd(o)));
    // módulo vendas fora da lista visível: 403
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { modulos_visiveis: 'stock' });
    assert.equal(erroDe(() => crm.portalVendas(cliente)).status, 403);
  } finally { t.fechar(); }
});

test('T58f/T58g: portalPedidos e portalEntregas devolvem só os dos clientes da conta, sem rascunhos nem dados internos', () => {
  const { t, outra, conta, cliente } = preparar();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const meu = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Meu', telefone: '923000602', empresa_id: t.emp1.id, conta_contratante_id: conta.id });
    const alheio = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Alheio', telefone: '923000603', empresa_id: t.emp1.id, conta_contratante_id: outra.id });
    const pedidoDe = (c: { id: string }, n: string, status: string) => t.store.inserir('quero_pedidos', { ...base, numero: n, request_id: 'rq-' + n, cliente_id: c.id, canal: 'VENDEDOR', status, observacoes: 'interno', motivo_cancelamento: 'interno', aprovado_por: 'x', aprovado_em: agora, endereco_entrega: 'Rua 1' });
    const p1 = pedidoDe(meu, 'P1', 'APROVADO'); pedidoDe(meu, 'P2', 'RASCUNHO'); const p3 = pedidoDe(alheio, 'P3', 'APROVADO');
    const local = t.registros.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém', tipo: 'ARMAZEM', principal: true });
    const entregaDe = (c: { id: string }, n: string, ped: { id: string }) => t.store.inserir('kubuka_entregas', { ...base, numero: n, pedido_id: ped.id, local_saida_id: local.id, cliente_id: c.id, status: 'PLANEADA', recebedor: 'Fulano', motivo: 'interno', latitude: -8.8, data_prevista: '2026-12-20' });
    entregaDe(meu, 'E1', p1); entregaDe(alheio, 'E2', p3);
    type Linhas = Record<string, unknown>[]; // tipo-unknown: linhas do portal, só lidas nos testes
    // tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
    const crm = (t as unknown as { crm: { portalPedidos: (u: object, p?: object) => { pedidos: Linhas }; portalEntregas: (u: object, p?: object) => { entregas: Linhas } } }).crm;
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { modulos_visiveis: 'pedidos,entregas' });
    const p = crm.portalPedidos(cliente).pedidos;
    assert.equal(p.length, 1); assert.equal(p[0]?.numero, 'P1'); assert.equal(p[0]?.cliente_nome, 'Salão Meu');
    for (const k of ['observacoes', 'motivo_cancelamento', 'aprovado_por']) assert.ok(!(k in (p[0] ?? {})), k);
    const e = crm.portalEntregas(cliente).entregas;
    assert.equal(e.length, 1); assert.equal(e[0]?.numero, 'E1');
    for (const k of ['recebedor', 'motivo', 'latitude']) assert.ok(!(k in (e[0] ?? {})), k);
    // a administração pré-visualiza a outra conta
    assert.equal(crm.portalPedidos(t.admin, { preview: true, conta_id: outra.id }).pedidos[0]?.numero, 'P3');
    assert.equal(crm.portalEntregas(t.admin, { preview: true, conta_id: outra.id }).entregas[0]?.numero, 'E2');
    // módulo fora da lista visível: 403
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { modulos_visiveis: 'stock' });
    assert.equal(erroDe(() => crm.portalPedidos(cliente)).status, 403);
    assert.equal(erroDe(() => crm.portalEntregas(cliente)).status, 403);
  } finally { t.fechar(); }
});

test('T58n: portalLojas devolve só os clientes da conta, sem contactos nem dados internos', () => {
  const { t, outra, conta, cliente } = preparar();
  try {
    t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Meu', codigo: 'S1', telefone: '923000701', nif: '999', email: 'a@b.ao', observacoes: 'interno', municipio: 'Viana', latitude: -8.9, longitude: 13.3, empresa_id: t.emp1.id, conta_contratante_id: conta.id });
    t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Alheio', telefone: '923000702', empresa_id: t.emp1.id, conta_contratante_id: outra.id });
    type Linhas = Record<string, unknown>[]; // tipo-unknown: linhas do portal, só lidas nos testes
    // tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
    const crm = (t as unknown as { crm: { portalLojas: (u: object, p?: object) => { lojas: Linhas } } }).crm;
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { modulos_visiveis: 'lojas' });
    const l = crm.portalLojas(cliente).lojas;
    assert.equal(l.length, 1); assert.equal(l[0]?.nome, 'Salão Meu'); assert.equal(l[0]?.cidade, 'Viana'); assert.equal(l[0]?.gps_confirmado, true);
    for (const k of ['telefone', 'nif', 'email', 'observacoes', 'vendedor_id', 'latitude']) assert.ok(!(k in (l[0] ?? {})), k);
    assert.equal(crm.portalLojas(t.admin, { preview: true, conta_id: outra.id }).lojas[0]?.nome, 'Salão Alheio');
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { modulos_visiveis: 'stock' });
    assert.equal(erroDe(() => crm.portalLojas(cliente)).status, 403);
  } finally { t.fechar(); }
});
