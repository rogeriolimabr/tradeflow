// Fichas de função (réplica de FichaFuncao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const R = 'fichas_funcao';

test('trava: código só COORD/SUP/REP/ADM, nome obrigatório, versão mínima 1', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { codigo: 'XXX', nome_funcao: 'Teste', empresa_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { codigo: 'SUP', nome_funcao: '  ', empresa_id: t.emp1.id })).detalhes.erros.nome_funcao);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { codigo: 'SUP', nome_funcao: 'Supervisor', versao_ficha: 0, empresa_id: t.emp1.id })).detalhes.erros.versao_ficha);
    const f = t.registros.criar(t.admin, R, { codigo: 'SUP', nome_funcao: 'Supervisor', empresa_id: t.emp1.id });
    assert.equal(f.versao_ficha, 1);
  } finally { t.fechar(); }
});

test('trava: só a gestão cria e edita; supervisor e promotor só leem a ficha do seu cargo', () => {
  const t = ambiente();
  try {
    const sup = t.registros.criar(t.admin, R, { codigo: 'SUP', nome_funcao: 'Supervisor', obrigacoes_diarias: 'Visitar lojas | foto | 18:00', empresa_id: t.emp1.id });
    const rep = t.registros.criar(t.admin, R, { codigo: 'REP', nome_funcao: 'Repositor', empresa_id: t.emp1.id });
    const supervisor = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    const vistas = (u: { id: string; nome: string; papel: string; ativo: boolean; empresa_id: string }) => t.registros.listar(u, R, {}).itens.map((i) => i.codigo);
    assert.deepEqual(vistas(supervisor), ['SUP']);
    assert.deepEqual(vistas(t.promotor1), ['REP']);
    assert.equal(erroDe(() => t.registros.criar(supervisor, R, { codigo: 'SUP', nome_funcao: 'X', empresa_id: t.emp1.id })).status, 403);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, R, rep.id, { missao: 'x' })).status, 403);
    assert.equal(t.registros.atualizar(t.gestor1, R, sup.id, { missao: 'Garantir cobertura' }).missao, 'Garantir cobertura');
  } finally { t.fechar(); }
});

test('trava: cliente sem acesso e empresa isolada', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.admin, R, { codigo: 'ADM', nome_funcao: 'Administração', empresa_id: t.emp1.id });
    const cliente = { id: 'u-c1', nome: 'Cli', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(erroDe(() => t.registros.listar(cliente, R, {})).status, 403);
    assert.equal(t.registros.listar({ id: 'u-g2', nome: 'G2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id }, R, {}).itens.length, 0);
  } finally { t.fechar(); }
});
