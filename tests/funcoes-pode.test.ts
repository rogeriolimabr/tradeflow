// RBAC configurável (TRBACc): `pode()` decide pela matriz da empresa e `usuarios.papel` só aceita funções ativas dela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { pode } from '../src/nucleo/permissoes.ts';
import { ligarMatrizDaEmpresa } from '../src/modulos/acesso/regras.ts';
import { permissoesDoPapel } from '../src/nucleo/registro.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const R = 'funcoes_acesso';

const lerPromotor = Object.entries(permissoesDoPapel('promotor')).find(([, acoes]) => acoes.includes('ler'));

test('trava: sem matriz ligada vale a sugestão dos módulos; com a matriz da empresa manda a empresa', () => {
  const t = ambiente();
  try {
    assert.ok(lerPromotor, 'a sugestão dá ao promotor pelo menos uma leitura');
    const chave = lerPromotor[0];
    assert.equal(pode(t.promotor1, 'ler', chave), true);
    // a empresa retira essa permissão à função promotor
    const f = t.registros.listar(t.admin, R, { empresa_id: t.emp1.id }).itens.find((x) => x.chave === 'promotor');
    assert.ok(f);
    t.registros.atualizar(t.admin, R, f.id, { permissoes: '{}' });
    // utilizador de um pedido novo: a matriz da empresa é ligada à entrada
    const doPedido = { ...t.promotor1 };
    ligarMatrizDaEmpresa(t.store, doPedido);
    assert.equal(pode(doPedido, 'ler', chave), false);
    // e dá-se outra permissão que a sugestão não dava
    t.registros.atualizar(t.admin, R, f.id, { permissoes: '{"crm_campanhas":["ler"]}' });
    const outro = { ...t.promotor1 };
    ligarMatrizDaEmpresa(t.store, outro);
    assert.equal(pode(outro, 'ler', 'crm_campanhas'), true);
    assert.equal(pode(outro, 'criar', 'crm_campanhas'), false);
    assert.equal(pode(outro, 'excluir', 'crm_campanhas'), false);
  } finally { t.fechar(); }
});

test('trava: função desativada ou inexistente na empresa = sem permissões; o administrador passa sempre; outra empresa não é afetada', () => {
  const t = ambiente();
  try {
    assert.ok(lerPromotor);
    const chave = lerPromotor[0];
    const f = t.registros.listar(t.admin, R, { empresa_id: t.emp1.id }).itens.find((x) => x.chave === 'promotor');
    assert.ok(f);
    t.registros.atualizar(t.admin, R, f.id, { ativo: false });
    const p1 = { ...t.promotor1 };
    ligarMatrizDaEmpresa(t.store, p1);
    assert.equal(pode(p1, 'ler', chave), false);
    // a empresa 2 mantém a sua matriz
    const p2 = { id: 'u-p2', nome: 'P2', papel: 'promotor', ativo: true, empresa_id: t.emp2.id };
    ligarMatrizDaEmpresa(t.store, p2);
    assert.equal(pode(p2, 'ler', chave), true);
    // o administrador não depende de funções
    ligarMatrizDaEmpresa(t.store, t.admin);
    assert.equal(pode(t.admin, 'excluir', chave), true);
  } finally { t.fechar(); }
});

test('trava: usuarios.papel tem de ser uma função ativa da empresa', () => {
  const t = ambiente();
  try {
    const novo = (papel: string, email: string) => () => t.registros.criar(t.admin, 'usuarios', { nome: 'Rui', email, papel, empresa_id: t.emp1.id });
    assert.equal(novo('supervisor', 'rui1@x.ao')().papel, 'supervisor');
    const f = t.registros.listar(t.admin, R, { empresa_id: t.emp1.id }).itens.find((x) => x.chave === 'supervisor');
    assert.ok(f);
    t.registros.atualizar(t.admin, R, f.id, { ativo: false });
    assert.ok(erroDe(novo('supervisor', 'rui2@x.ao')).detalhes?.erros?.papel);
    // a empresa 2 não foi tocada
    t.registros.criar(t.admin, 'usuarios', { nome: 'Rui', email: 'rui3@x.ao', papel: 'supervisor', empresa_id: t.emp2.id });
    // o administrador continua a poder ser criado sem empresa
    assert.equal(t.registros.criar(t.admin, 'usuarios', { nome: 'Adm', email: 'adm2@x.ao', papel: 'admin' }).papel, 'admin');
  } finally { t.fechar(); }
});
