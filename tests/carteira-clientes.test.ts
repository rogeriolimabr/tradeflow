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
