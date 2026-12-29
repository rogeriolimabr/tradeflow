// T58q — recursos crm_log_auditoria e crm_operacoes_controlo (réplica de LogAuditoria e OperacaoControlo): só do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: o registo de auditoria só o servidor cria; é imutável e não se arquiva', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_log_auditoria', { entidade: 'Campanha', entidade_id: 'c1', tipo: 'CAMPANHA_EDITADA', data_hora: '2026-12-29T10:00:00Z', empresa_id: t.emp1.id })).status >= 400);
    const r = t.registros.criar(t.admin, 'crm_log_auditoria', { empresa_id: t.emp1.id }, { porServico: true, definir: { entidade: 'Campanha', entidade_id: 'c1', tipo: 'CAMPANHA_EDITADA', resumo: 'Alteração registada.', utilizador_id: t.admin.id, data_hora: '2026-12-29T10:00:00Z' } });
    assert.equal(r.tipo, 'CAMPANHA_EDITADA');
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_log_auditoria', r.id, { entidade_id: 'c2' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.admin, 'crm_log_auditoria', r.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: a operação de controlo só o servidor cria e muda; a gestão só a consulta; não se arquiva', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'crm_operacoes_controlo', { entidade: 'Despesa', entidade_id: 'd1', payload_json: '{}', empresa_id: t.emp1.id })).status >= 400);
    const o = t.registros.criar(t.admin, 'crm_operacoes_controlo', { empresa_id: t.emp1.id }, { porServico: true, definir: { entidade: 'Despesa', entidade_id: 'd1', payload_json: '{"a":1}' } });
    assert.equal(o.estado, 'PENDENTE');
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'crm_operacoes_controlo', o.id, { estado: 'CONFIRMADA' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_operacoes_controlo', { entidade: 'Despesa', entidade_id: 'd2', payload_json: '{}' })).status >= 400);
    const c = t.registros.atualizar(t.admin, 'crm_operacoes_controlo', o.id, {}, { porServico: true, definir: { estado: 'MANUAL', motivo_manual: 'Sem comprovativo de gravação' } });
    assert.equal(c.estado, 'MANUAL');
    assert.ok(erroDe(() => t.registros.arquivar(t.admin, 'crm_operacoes_controlo', o.id)).status >= 400);
    assert.ok(t.registros.listar(t.gestor1, 'crm_operacoes_controlo').total >= 0);
  } finally { t.fechar(); }
});
