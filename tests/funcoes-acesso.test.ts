// RBAC configurável (TRBACb): funções e permissões por empresa. Uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const R = 'funcoes_acesso';
const GERIR = JSON.stringify({ gerir_funcoes: ['editar'] });

test('trava: empresa nova nasce com a sugestão dos módulos (gestor gere as funções) e a função admin não existe', () => {
  const t = ambiente();
  try {
    const funcoes = t.registros.listar(t.admin, R, { empresa_id: t.emp1.id }).itens;
    const chaves = funcoes.map((f) => f.chave);
    assert.ok(chaves.includes('gestor') && chaves.includes('promotor') && chaves.includes('supervisor'));
    assert.ok(!chaves.includes('admin'));
    const gestor = funcoes.find((f) => f.chave === 'gestor');
    assert.ok(String(gestor?.permissoes).includes('gerir_funcoes'));
  } finally { t.fechar(); }
});

test('trava: permissões só do catálogo (recurso e ação existentes), chave válida e nunca «admin»', () => {
  const t = ambiente();
  try {
    const nova = (chave: string, permissoes: string) => () => t.registros.criar(t.gestor1, R, { chave, nome: 'X', permissoes, empresa_id: t.emp1.id });
    assert.ok(erroDe(nova('caixa', '{"recurso_inexistente":["ler"]}')).detalhes?.erros?.permissoes);
    assert.ok(erroDe(nova('caixa', '{"empresas":["voar"]}')).detalhes?.erros?.permissoes);
    assert.ok(erroDe(nova('caixa', '{"empresas":["excluir"]}')).detalhes?.erros?.permissoes);
    assert.ok(erroDe(nova('caixa', 'isto não é json')).detalhes?.erros?.permissoes);
    assert.ok(erroDe(nova('admin', '{}')).detalhes?.erros?.permissoes);
    assert.ok(erroDe(nova('Caixa Geral', '{}')).detalhes?.erros?.permissoes);
    const ok = t.registros.criar(t.gestor1, R, { chave: 'caixa', nome: 'Caixa', permissoes: '{"empresas":["ler","ler"]}', empresa_id: t.emp1.id });
    assert.equal(ok.permissoes, '{"empresas":["ler"]}');
  } finally { t.fechar(); }
});

test('trava: quem não é admin não concede o que não tem; o promotor não edita funções', () => {
  const t = ambiente();
  try {
    // o gestor não tem permissão sobre `crm_campanhas`: não a pode dar a ninguém
    const erro = erroDe(() => t.registros.criar(t.gestor1, R, { chave: 'financas', nome: 'Finanças', permissoes: '{"cobrancas_pendencias":["ler"],"crm_campanhas":["ler"]}', empresa_id: t.emp1.id }));
    assert.ok(erro.detalhes?.erros?.permissoes);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, R, { chave: 'x', nome: 'X', permissoes: '{}', empresa_id: t.emp1.id })).status, 403);
    // o admin concede qualquer coisa do catálogo
    const f = t.registros.criar(t.admin, R, { chave: 'financas', nome: 'Finanças', permissoes: '{"crm_campanhas":["ler"]}', empresa_id: t.emp1.id });
    assert.equal(f.permissoes, '{"crm_campanhas":["ler"]}');
  } finally { t.fechar(); }
});

test('trava: a empresa nunca fica sem uma função que edite funções (editar, desativar e arquivar)', () => {
  const t = ambiente();
  try {
    const gestor = t.registros.listar(t.admin, R, { empresa_id: t.emp1.id }).itens.find((f) => f.chave === 'gestor');
    assert.ok(gestor);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, R, gestor.id, { permissoes: '{"empresas":["ler"]}' })).detalhes?.erros?.permissoes);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, R, gestor.id, { ativo: false })).detalhes?.erros?.permissoes);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, R, gestor.id)).status, 409);
    // com outra função que também edita, já se pode mudar a do gestor
    t.registros.criar(t.admin, R, { chave: 'rh', nome: 'RH', permissoes: GERIR, empresa_id: t.emp1.id });
    assert.equal(t.registros.atualizar(t.admin, R, gestor.id, { permissoes: '{"empresas":["ler"]}' }).permissoes, '{"empresas":["ler"]}');
  } finally { t.fechar(); }
});

test('trava: a chave é única por empresa e não muda; cada alteração fica na auditoria; empresas isoladas', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { chave: 'gestor', nome: 'Outro', permissoes: GERIR, empresa_id: t.emp1.id })).status >= 400);
    const rh = t.registros.criar(t.admin, R, { chave: 'rh', nome: 'RH', permissoes: GERIR, empresa_id: t.emp1.id });
    const mudada = t.registros.atualizar(t.admin, R, rh.id, { chave: 'outra', nome: 'Recursos humanos' });
    assert.equal(mudada.chave, 'rh');
    assert.equal(mudada.nome, 'Recursos humanos');
    const entradas = t.store.todos('auditoria').filter((a) => a.recurso === R && a.registro_id === rh.id);
    assert.ok(entradas.length >= 2);
    const outra = { id: 'u-g2', nome: 'G2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.ok(!t.registros.listar(outra, R, {}).itens.some((f) => f.id === rh.id));
  } finally { t.fechar(); }
});
