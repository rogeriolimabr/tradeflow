// RBAC configurável (TRBACd): o ecrã recebe a matriz da função e esconde o que não pode; gestão só com `gerir_funcoes`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { pode } from '../src/nucleo/permissoes.ts';
import { alternarPermissao } from '../src/nucleo/rbac.ts';
import { usuarioPublico } from '../src/modulos/acesso/servidor/usuario-publico.ts';
import { navegacaoDoPerfil } from '../src/modulos/acesso/navegacao.ts';
import { permissoesDoPapel } from '../src/nucleo/registro.ts';

// o ecrã trata null como ausente
const doEcra = (p: NonNullable<ReturnType<typeof usuarioPublico>>) => ({ ...p, papel: p.papel ?? undefined, ativo: p.ativo ?? undefined });

test('o usuário público leva a matriz da função da empresa e o ecrã decide por ela', () => {
  const t = ambiente();
  try {
    const f = t.registros.listar(t.admin, 'funcoes_acesso', { empresa_id: t.emp1.id }).itens.find((x) => x.chave === 'promotor');
    assert.ok(f);
    t.registros.atualizar(t.admin, 'funcoes_acesso', f.id, { permissoes: '{"crm_campanhas":["ler"]}' });
    const pub = usuarioPublico(t.store, t.promotor1);
    assert.ok(pub);
    assert.deepEqual(pub.permissoes, { crm_campanhas: ['ler'] });
    // sem hash nem matriz ligada ao servidor: o ecrã usa só o que o servidor enviou
    assert.equal(pode(doEcra(pub), 'ler', 'crm_campanhas'), true);
    assert.equal(pode(doEcra(pub), 'criar', 'crm_campanhas'), false);
    assert.equal(pode(doEcra(pub), 'ler', 'empresas'), false);
  } finally { t.fechar(); }
});

test('empresa sem funções: permissoes = null e vale a sugestão dos módulos', () => {
  const t = ambiente();
  try {
    const semFuncoes = { ...t.promotor1, empresa_id: 'sem-funcoes' };
    const pub = usuarioPublico(t.store, semFuncoes);
    assert.ok(pub);
    assert.equal(pub.permissoes, null);
    const limpo = pub;
    const [chave] = Object.entries(permissoesDoPapel('promotor')).find(([, a]) => a.includes('ler')) ?? [];
    assert.ok(chave);
    assert.equal(pode(doEcra(limpo), 'ler', chave), true);
  } finally { t.fechar(); }
});

test('o menu «Funções e permissões» só aparece a quem tem gerir_funcoes', () => {
  const t = ambiente();
  try {
    const itens = (u: typeof t.promotor1) => navegacaoDoPerfil(u, { pode }).grupos.flatMap((g) => g.itens).map((i) => i.href);
    assert.equal(itens(t.promotor1).includes('/funcoes'), false);
    assert.equal(itens(t.gestor1).includes('/funcoes'), true);
  } finally { t.fechar(); }
});

test('alternarPermissao liga e desliga sem repetir nem deixar entradas vazias', () => {
  const base = { visitas: ['ler'] };
  const ligada = alternarPermissao(base, 'visitas', 'criar', true);
  assert.deepEqual(ligada, { visitas: ['criar', 'ler'] });
  assert.deepEqual(alternarPermissao(ligada, 'visitas', 'criar', true), ligada);
  assert.deepEqual(alternarPermissao(base, 'visitas', 'ler', false), {});
  assert.deepEqual(base, { visitas: ['ler'] }, 'não altera o original');
});
