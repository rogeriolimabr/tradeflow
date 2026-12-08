// Ciclo de convite e acesso da equipa (fichaCadastralOlive/validacaoAcessoOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarAcaoAcesso, type CadastroParaAcesso, type ContextoAcesso } from '../src/modulos/organizacao/acesso-equipa.ts';

const base: CadastroParaAcesso = { email: 'ana@x.ao', estado_convite: 'POR_CONVIDAR', estado_acesso: 'A_CONFIGURAR', funcao: 'VENDEDOR', user_id: null };
const ctx: ContextoAcesso = { administradores_ativos: 2 };
const erro = (r: ReturnType<typeof aplicarAcaoAcesso>) => (r.ok ? '' : r.erro);

test('convidar: exige e-mail válido, não repete convite pendente ou aceite, permite reenviar expirado/cancelado', () => {
  assert.deepEqual(aplicarAcaoAcesso(base, 'convidar', ctx), { ok: true, estado_convite: 'PENDENTE', estado_acesso: 'A_CONFIGURAR' });
  assert.match(erro(aplicarAcaoAcesso({ ...base, email: 'sem-arroba' }, 'convidar', ctx)), /e-mail/);
  assert.match(erro(aplicarAcaoAcesso({ ...base, estado_convite: 'PENDENTE' }, 'convidar', ctx)), /pendente/);
  assert.match(erro(aplicarAcaoAcesso({ ...base, estado_convite: 'ACEITE' }, 'convidar', ctx)), /aceite/);
  for (const e of ['EXPIRADO', 'CANCELADO'] as const) assert.equal(aplicarAcaoAcesso({ ...base, estado_convite: e }, 'convidar', ctx).ok, true);
});

test('aceitar, expirar e cancelar só valem para convite pendente; aceitar ativa o acesso', () => {
  const p = { ...base, estado_convite: 'PENDENTE' as const };
  assert.deepEqual(aplicarAcaoAcesso(p, 'aceitar', ctx), { ok: true, estado_convite: 'ACEITE', estado_acesso: 'ATIVO' });
  assert.deepEqual(aplicarAcaoAcesso(p, 'expirar', ctx), { ok: true, estado_convite: 'EXPIRADO', estado_acesso: 'A_CONFIGURAR' });
  assert.deepEqual(aplicarAcaoAcesso(p, 'cancelar_convite', ctx), { ok: true, estado_convite: 'CANCELADO', estado_acesso: 'A_CONFIGURAR' });
  for (const a of ['aceitar', 'expirar', 'cancelar_convite'] as const) assert.equal(aplicarAcaoAcesso(base, a, ctx).ok, false);
});

test('desativar: só acesso ativo, nunca o próprio, nunca o último administrador; reativar só inativo', () => {
  const ativo: CadastroParaAcesso = { ...base, estado_convite: 'ACEITE', estado_acesso: 'ATIVO', user_id: 'u1' };
  assert.equal(aplicarAcaoAcesso(ativo, 'desativar', ctx).ok, true);
  assert.equal(aplicarAcaoAcesso(base, 'desativar', ctx).ok, false);
  const proprio = aplicarAcaoAcesso(ativo, 'desativar', { ...ctx, ator_user_id: 'u1' });
  assert.equal(proprio.ok, false);
  assert.equal(proprio.ok ? 0 : proprio.estado, 403);
  const admin = { ...ativo, funcao: 'ADMIN' };
  assert.match(erro(aplicarAcaoAcesso(admin, 'desativar', { administradores_ativos: 1 })), /último administrador/);
  assert.equal(aplicarAcaoAcesso(admin, 'desativar', { administradores_ativos: 2 }).ok, true);
  assert.equal(aplicarAcaoAcesso({ ...ativo, estado_acesso: 'INATIVO' }, 'reativar', ctx).ok, true);
  assert.equal(aplicarAcaoAcesso(ativo, 'reativar', ctx).ok, false);
});

test('cadastro arquivado recusa qualquer ação', () => {
  for (const a of ['convidar', 'aceitar', 'expirar', 'cancelar_convite', 'desativar', 'reativar'] as const) assert.equal(aplicarAcaoAcesso({ ...base, arquivado: true }, a, ctx).ok, false);
});

test('acesso inativo: não se convida nem se aceita (a reativação é da administração)', () => {
  const inativo: CadastroParaAcesso = { ...base, estado_acesso: 'INATIVO' };
  assert.match(erro(aplicarAcaoAcesso(inativo, 'convidar', ctx)), /inativo/);
  assert.match(erro(aplicarAcaoAcesso({ ...inativo, estado_convite: 'PENDENTE' }, 'aceitar', ctx)), /inativo/);
});
