// T49d — regras puras dos ecrãs de Links de gestão e Pessoas da gestão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contarEmailsAutorizados, linkGestaoExpirado, ordenarLinksGestao, resumoDeLinksGestao } from '../src/modulos/campo/links-gestao-ecra.ts';
import { ordenarPessoasGestao, resumoDePessoasGestao } from '../src/modulos/campo/pessoas-gestao-ecra.ts';

const AGORA = Date.parse('2026-12-15T12:00:00Z');

test('links de gestão: conta e-mails (JSON inválido = 0) e deteta expirados só entre os ativos', () => {
  assert.equal(contarEmailsAutorizados('["a@x.ao","b@x.ao"]'), 2);
  assert.equal(contarEmailsAutorizados('isto não é json'), 0);
  assert.equal(contarEmailsAutorizados(null), 0);
  assert.equal(linkGestaoExpirado({ id: '1', ativo: true, expira_em: '2026-12-01T00:00:00Z' }, AGORA), true);
  assert.equal(linkGestaoExpirado({ id: '2', ativo: false, expira_em: '2026-12-01T00:00:00Z' }, AGORA), false);
  assert.equal(linkGestaoExpirado({ id: '3', ativo: true, expira_em: '2027-01-01T00:00:00Z' }, AGORA), false);
});

test('links de gestão: válidos, expirados e revogados por esta ordem; resumo soma acessos', () => {
  const l = [
    { id: 'rev', ativo: false, criado_em: '2026-12-14', acessos: 2 },
    { id: 'exp', ativo: true, expira_em: '2026-12-01T00:00:00Z', criado_em: '2026-12-13', acessos: 1 },
    { id: 'v1', ativo: true, expira_em: '2027-01-01T00:00:00Z', criado_em: '2026-12-10', acessos: 3 },
    { id: 'v2', ativo: true, expira_em: '2027-01-01T00:00:00Z', criado_em: '2026-12-12', acessos: -4 },
  ];
  assert.deepEqual(ordenarLinksGestao(l, AGORA).map((x) => x.id), ['v2', 'v1', 'exp', 'rev']);
  assert.deepEqual(resumoDeLinksGestao(l, AGORA), { validos: 2, expirados: 1, revogados: 1, acessos: 6 });
});

test('pessoas da gestão: pendentes primeiro, depois ativos e inativos, por nome; resumo por função só dos ativos', () => {
  const p = [
    { id: '1', nome: 'Zita', status: 'ATIVO', funcao: 'GESTOR' },
    { id: '2', nome: 'Ana', status: 'INATIVO', funcao: 'GESTOR' },
    { id: '3', nome: 'Bruno', status: 'PENDENTE', funcao: 'SUPERVISOR' },
    { id: '4', nome: 'Carla', status: 'ATIVO', funcao: 'GESTOR' },
  ];
  assert.deepEqual(ordenarPessoasGestao(p).map((x) => x.id), ['3', '4', '1', '2']);
  assert.deepEqual(resumoDePessoasGestao(p), { pendentes: 1, ativas: 2, inativas: 1, porFuncao: { GESTOR: 2 } });
});
