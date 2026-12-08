// T53l — a matriz de permissões por função liga à criação e edição de clientes (criar_cliente / editar_cliente).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava (T53l): quem tem cadastro de equipa ATIVO fica limitado à matriz; sem cadastro ou inativo vale só o perfil', () => {
  const t = ambiente();
  try {
    const ger = t.gestor1;
    const agora = new Date().toISOString();
    const cad = t.store.inserir('cadastros_equipa', { empresa_id: ger.empresa_id, nome: 'Pessoa', email: 'g@x.ao', funcao: 'FINANCEIRO', matricula: 'M-1', user_id: ger.id, estado_convite: 'ACEITE', estado_acesso: 'ATIVO', criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 });
    // FINANCEIRO não cria nem edita clientes
    assert.equal(erroDe(() => t.registros.criar(ger, 'crm_clientes', { nome: 'Salão A', telefone: '923000001', empresa_id: ger.empresa_id })).status, 403);
    // VENDEDOR cria e edita
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'VENDEDOR' });
    const c = t.registros.criar(ger, 'crm_clientes', { nome: 'Salão A', telefone: '923000001', empresa_id: ger.empresa_id });
    assert.equal(t.registros.atualizar(ger, 'crm_clientes', c.id, { nome: 'Salão A2' }).nome, 'Salão A2');
    // COORDENADORA cria mas não edita
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'COORDENADORA' });
    t.registros.criar(ger, 'crm_clientes', { nome: 'Salão B', telefone: '923000002', empresa_id: ger.empresa_id });
    assert.equal(erroDe(() => t.registros.atualizar(ger, 'crm_clientes', c.id, { nome: 'Salão A3' })).status, 403);
    // acesso inativo: vale só o perfil
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'FINANCEIRO', estado_acesso: 'INATIVO' });
    assert.equal(t.registros.atualizar(ger, 'crm_clientes', c.id, { nome: 'Salão A4' }).nome, 'Salão A4');
  } finally { t.fechar(); }
});
