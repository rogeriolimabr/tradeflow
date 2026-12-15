// T53p — atribuir a carteira de um cliente (réplica de atribuirCarteira do Base44).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava (T53p): responsável da carteira existe, é da empresa e está ativo; trocar de responsável só a administração', () => {
  const t = ambiente();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const ativo = t.store.inserir('colaboradores', { ...base, nome: 'Vendedor Ativo', funcao: 'VENDEDOR', status: 'ATIVO' });
    const inativo = t.store.inserir('colaboradores', { ...base, nome: 'Vendedor Inativo', funcao: 'VENDEDOR', status: 'INATIVO' });
    const outro = t.store.inserir('colaboradores', { ...base, nome: 'Outro Ativo', funcao: 'VENDEDOR', status: 'ATIVO' });
    const cli = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão P', telefone: '923000010', empresa_id: t.emp1.id });
    // responsável inexistente ou inativo: recusado
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: 'nao-existe' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: inativo.id })).status >= 400);
    // colaborador ativo de outra empresa: recusado
    const deOutra = t.store.inserir('colaboradores', { empresa_id: t.emp2.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1, nome: 'Vendedor Outra Empresa', funcao: 'VENDEDOR', status: 'ATIVO' });
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: deOutra.id })).status >= 400);
    // administração atribui
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: ativo.id }).vendedor_id, ativo.id);
    // gestor (sem ser administração) não troca de responsável
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { vendedor_id: outro.id })).status, 403);
    // administração troca
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: outro.id }).vendedor_id, outro.id);
  } finally { t.fechar(); }
});

test('auditoria (T53q): a atribuição e a troca de carteira ficam registadas com quem, antes e depois', () => {
  const t = ambiente();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const a = t.store.inserir('colaboradores', { ...base, nome: 'Vendedor A', funcao: 'VENDEDOR', status: 'ATIVO' });
    const b = t.store.inserir('colaboradores', { ...base, nome: 'Vendedor B', funcao: 'VENDEDOR', status: 'ATIVO' });
    const cli = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Q', telefone: '923000011', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: a.id });
    t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: b.id });
    const lista = t.auditoria.listar(t.admin, { recurso: 'crm_clientes', registro_id: cli.id, por_pagina: '50' }).itens;
    const trocas = lista.filter((e) => e.acao === 'editar' && e.alteracoes && typeof e.alteracoes === 'object' && 'vendedor_id' in e.alteracoes);
    assert.equal(trocas.length, 2);
    // tipo-unknown: valores arbitrários do JSON de auditoria, só comparados
    const pares = trocas.map((e) => (e.alteracoes as Record<string, [unknown, unknown]>).vendedor_id ?? []);
    assert.ok(pares.some(([antes, depois]) => (antes ?? null) === null && depois === a.id), 'atribuição inicial registada');
    assert.ok(pares.some(([antes, depois]) => antes === a.id && depois === b.id), 'troca registada');
    assert.ok(trocas.every((e) => e.usuario_id === t.admin.id), 'quem alterou registado');
    // edição sem mexer na carteira não gera diferença de vendedor_id
    t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { observacoes: 'nota' });
    const depois = t.auditoria.listar(t.admin, { recurso: 'crm_clientes', registro_id: cli.id, por_pagina: '50' }).itens;
    assert.equal(depois.filter((e) => e.alteracoes && typeof e.alteracoes === 'object' && 'vendedor_id' in e.alteracoes).length, 2);
  } finally { t.fechar(); }
});

test('supervisor da carteira (T53r): chefia ativa da empresa; trocar só a administração', () => {
  const t = ambiente();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const sup = t.store.inserir('colaboradores', { ...base, nome: 'Supervisor Ativo', funcao: 'SUPERVISOR', status: 'ATIVO' });
    const sup2 = t.store.inserir('colaboradores', { ...base, nome: 'Supervisor Dois', funcao: 'SUPERVISOR', status: 'ATIVO' });
    const vend = t.store.inserir('colaboradores', { ...base, nome: 'Vendedor R', funcao: 'VENDEDOR', status: 'ATIVO' });
    const inativo = t.store.inserir('colaboradores', { ...base, nome: 'Supervisor Inativo', funcao: 'SUPERVISOR', status: 'INATIVO' });
    const cli = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão R', telefone: '923000012', empresa_id: t.emp1.id });
    // vendedor não é chefia; inativo e inexistente recusados
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { supervisor_id: vend.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { supervisor_id: inativo.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { supervisor_id: 'nao-existe' })).status >= 400);
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { supervisor_id: sup.id }).supervisor_id, sup.id);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { supervisor_id: sup2.id })).status, 403);
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { supervisor_id: sup2.id }).supervisor_id, sup2.id);
  } finally { t.fechar(); }
});

test('trava (#212): limpar e reatribuir vendedor ou supervisor não contorna a administração', () => {
  const t = ambiente();
  try {
    const agora = new Date().toISOString();
    const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const a = t.store.inserir('colaboradores', { ...base, nome: 'Vend A', funcao: 'VENDEDOR', status: 'ATIVO' });
    const b = t.store.inserir('colaboradores', { ...base, nome: 'Vend B', funcao: 'VENDEDOR', status: 'ATIVO' });
    const cli = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Q', telefone: '923000011', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: a.id });
    // gestor não limpa (nem troca) o vendedor já atribuído
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { vendedor_id: null })).status, 403);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { vendedor_id: b.id })).status, 403);
    // editar outros campos mantém o vendedor e continua permitido
    t.registros.atualizar(t.gestor1, 'crm_clientes', cli.id, { nome: 'Salão Q2' });
    // a administração limpa e reatribui
    t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: null });
    assert.equal(t.registros.atualizar(t.admin, 'crm_clientes', cli.id, { vendedor_id: b.id }).vendedor_id, b.id);
  } finally { t.fechar(); }
});
