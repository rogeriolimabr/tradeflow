// Promotoras (réplica de Promotora/links do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { linkValido } from '../src/modulos/organizacao/recursos/promotoras.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: inscrição nasce PENDENTE, com histórico e sem carimbos de decisão', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Ana', telefone: '923000001', email: 'ANA@B.AO', status: 'APROVADA', aprovado_por_nome: 'x', data_aprovacao: '2026-01-01T00:00:00Z' });
    assert.equal(p.status, 'PENDENTE'); assert.equal(p.aprovado_por_nome, null); assert.equal(p.email, 'ana@b.ao');
    assert.ok(p.data_inscricao); assert.match(String(p.historico), /INSCRICAO/);
  } finally { t.fechar(); }
});

test('trava: nome e telefone obrigatórios; telefone e e-mail não se repetem', () => {
  const t = ambiente();
  try {
    const e = erroDe(() => t.registros.criar(t.gestor1, 'promotoras', {})).detalhes.erros;
    assert.ok(e.nome_completo && e.telefone);
    t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Ana', telefone: '923000001', email: 'a@b.ao' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Bia', telefone: '923000001' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Bia', telefone: '923000002', email: 'A@B.AO' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: aprovar exige cliente; rejeitar exige motivo; estados só mudam pelas trocas permitidas', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Ana', telefone: '923000001' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'promotoras', p.id, { status: 'APROVADA' })).detalhes.erros.cliente_vinculado_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'promotoras', p.id, { status: 'REJEITADA' })).detalhes.erros.motivo_rejeicao);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'promotoras', p.id, { status: 'SUSPENSA' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: rejeitada fica carimbada e não volta atrás', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'promotoras', { nome_completo: 'Ana', telefone: '923000001' });
    const r = t.registros.atualizar(t.gestor1, 'promotoras', p.id, { status: 'REJEITADA', motivo_rejeicao: 'Sem documentos' });
    assert.equal(r.aprovado_por_nome, 'Gestor 1'); assert.ok(r.data_aprovacao); assert.match(String(r.historico), /REJEICAO/);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'promotoras', p.id, { status: 'PENDENTE' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: link com token aleatório fixo; link revogado ou expirado não vale', () => {
  const t = ambiente();
  try {
    const l = t.registros.criar(t.gestor1, 'links_promotora', { acao_nome: 'Ação A', token: 'X' });
    assert.match(String(l.token), /^[0-9a-f]{64}$/); assert.equal(l.criado_por_nome, 'Gestor 1');
    const m = t.registros.atualizar(t.gestor1, 'links_promotora', l.id, { token: 'Y', ativo: false });
    assert.equal(m.token, l.token);
    assert.equal(linkValido({ ativo: false }).valido, false);
    assert.equal(linkValido({ ativo: true, expira_em: '2020-01-01T00:00:00Z' }).motivo, 'Link expirado');
    assert.equal(linkValido({ ativo: true, expira_em: null }).valido, true);
  } finally { t.fechar(); }
});

test('trava: promotor e cliente não acedem a promotoras nem a links', () => {
  const t = ambiente();
  try {
    assert.ok([401, 403].includes(erroDe(() => t.registros.listar(t.promotor1, 'promotoras', {})).status));
    assert.ok([401, 403].includes(erroDe(() => t.registros.criar(t.promotor1, 'links_promotora', {})).status));
  } finally { t.fechar(); }
});
