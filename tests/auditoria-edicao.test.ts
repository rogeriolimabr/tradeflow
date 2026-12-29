// T58p — auditoria de edição (réplica de oliveAuditoriaEdicao.ts): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararAuditoria, decidirPublicacao, resumoAuditoria, tipoAuditoria, ErroAuditoria } from '../src/modulos/crm/auditoria-edicao.ts';

const atual = { id: 'c1', nome: 'A', is_teste: true };
const op = (info: unknown, extra: Record<string, unknown> = {}) => ({ id: 'op1', payload_json: JSON.stringify(info), ...extra }); // tipo-unknown: payload de teste

test('snapshot: só os campos alterados, ausente = null, versão +1, request_id gerado', () => {
  const { info } = prepararAuditoria('Campanha', atual, { versao_edicao: 3 }, { nome: 'B', orcamento: 5 }, () => 'rid');
  assert.deepEqual(info.valores_anteriores, { nome: 'A', orcamento: null });
  assert.deepEqual(info.valores_novos, { nome: 'B', orcamento: 5 });
  assert.equal(info.versao_anterior, 3); assert.equal(info.versao_nova, 4);
  assert.equal(info.request_id, 'rid'); assert.equal(info.tipo, 'CAMPANHA_EDITADA'); assert.equal(info.is_teste, true);
});

test('tipo: despesa corrigida/editada; request_id dado é mantido', () => {
  assert.equal(tipoAuditoria('Despesa', 'corrigir'), 'DESPESA_CORRIGIDA');
  assert.equal(tipoAuditoria('Despesa'), 'DESPESA_EDITADA');
  assert.equal(tipoAuditoria('Publicacao'), 'PUBLICACAO_EDITADA');
  assert.equal(tipoAuditoria('Influencer'), 'INFLUENCER_EDITADO');
  assert.equal(prepararAuditoria('Despesa', atual, { versao_edicao: 0, request_id: 'x' }, { v: 1 }, () => 'n').info.request_id, 'x');
});

test('trava: snapshot acima de 16000 bytes é recusado com 400', () => {
  try { prepararAuditoria('Campanha', atual, { versao_edicao: 0 }, { texto: 'x'.repeat(17000) }, () => 'n'); assert.fail('devia recusar'); }
  catch (e) { assert.ok(e instanceof ErroAuditoria); assert.equal(e.status, 400); }
});

test('publicação: snapshot inválido, legado ou de outra entidade vai para revisão manual', () => {
  assert.equal(decidirPublicacao({ id: 'op1', payload_json: '{trunc' }, [], ['op1']).estado, 'manual');
  assert.equal(decidirPublicacao(op({ protocolo: 1, entidade: 'Campanha' }), [], ['op1']).estado, 'manual');
  assert.equal(decidirPublicacao(op({ protocolo: 2, entidade: 'Cliente' }), [], ['op1']).estado, 'manual');
});

test('publicação: snapshot incompleto (sem id, versões ou valores) é manual', () => {
  assert.equal(decidirPublicacao(op({ protocolo: 2, entidade: 'Campanha' }), [], ['op1']).estado, 'manual');
  assert.equal(decidirPublicacao(op({ protocolo: 2, entidade: 'Campanha', entidade_id: 'c1' }), [], ['op1']).estado, 'manual');
});

test('publicação: log duplicado é manual, um log confirma, sem comprovativo não fabrica, claim em curso é manual', () => {
  const info = prepararAuditoria('Campanha', atual, { versao_edicao: 0 }, { nome: 'B' }, () => 'n').info;
  assert.equal(decidirPublicacao(op(info), [{ id: 'a' }, { id: 'b' }], ['op1']).estado, 'manual');
  assert.deepEqual(decidirPublicacao(op(info), [{ id: 'a' }], undefined), { estado: 'confirmada', auditoria_id: 'a' });
  assert.equal(decidirPublicacao(op(info), [], ['outra']).estado, 'manual');
  assert.equal(decidirPublicacao(op(info), [], undefined).estado, 'manual');
  assert.equal(decidirPublicacao(op(info, { auditoria_claim_token: 't' }), [], ['op1']).estado, 'manual');
  assert.equal(decidirPublicacao(op(info), [], ['op1']).estado, 'publicar');
});

test('resumo: normal e recuperado, com motivo', () => {
  const info = prepararAuditoria('Despesa', atual, { versao_edicao: 1, motivo: 'erro' }, { v: 1 }, () => 'n').info;
  assert.deepEqual(resumoAuditoria(info, 'op1', false), { tipo: 'DESPESA_EDITADA', resumo: 'Alteração registada. Operação op1 | Motivo: erro' });
  assert.equal(resumoAuditoria(info, 'op1', true).tipo, 'DESPESA_EDITADO_RECUPERADO');
});
