// T58r — crm.auditarEdicao ligado a marketing e despesas: cada edição deixa operação CONFIRMADA e registo de auditoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

test('editar uma campanha grava a operação de controlo e o registo de auditoria com antes/depois', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'Verão', orcamento_previsto: 1000, empresa_id: t.emp1.id });
    assert.equal(t.registros.listar(t.admin, 'crm_log_auditoria').total, 0, 'criar não gera auditoria');
    t.registros.atualizar(t.admin, 'crm_campanhas', c.id, { orcamento_previsto: 2500 });
    const logs = t.registros.listar(t.admin, 'crm_log_auditoria').itens;
    assert.equal(logs.length, 1);
    const log = logs[0]!;
    assert.equal(log.tipo, 'CAMPANHA_EDITADA');
    assert.equal(log.entidade_id, c.id);
    assert.equal(log.utilizador_id, t.admin.id);
    const ops = t.registros.listar(t.admin, 'crm_operacoes_controlo').itens;
    assert.equal(ops.length, 1);
    const op = ops[0]!;
    assert.equal(op.estado, 'CONFIRMADA');
    assert.equal(op.auditoria_id, log.id);
    assert.equal(log.operacao_id, op.id);
    const snap = JSON.parse(String(op.payload_json));
    assert.deepEqual(snap.valores_anteriores, { orcamento_previsto: 1000 });
    assert.deepEqual(snap.valores_novos, { orcamento_previsto: 2500 });
    assert.equal(snap.versao_nova, snap.versao_anterior + 1);
  } finally { t.fechar(); }
});

test('edição sem alteração real não gera auditoria; influencer e publicação têm o seu tipo', () => {
  const t = ambiente();
  try {
    const i = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_influencers', i.id, { nome: 'Ana' });
    assert.equal(t.registros.listar(t.admin, 'crm_log_auditoria').total, 0);
    t.registros.atualizar(t.admin, 'crm_influencers', i.id, { nome: 'Ana Paula' });
    const c = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'C', empresa_id: t.emp1.id });
    const p = t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: c.id, canal: 'Instagram', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_publicacoes', p.id, { canal: 'TikTok' });
    const tipos = t.registros.listar(t.admin, 'crm_log_auditoria').itens.map((l) => l.tipo).sort();
    assert.deepEqual(tipos, ['INFLUENCER_EDITADO', 'PUBLICACAO_EDITADA']);
  } finally { t.fechar(); }
});

test('despesa: editar é DESPESA_EDITADA; corrigir uma contabilizada é DESPESA_CORRIGIDA com o motivo', () => {
  const t = ambiente();
  try {
    const d = t.registros.criar(t.admin, 'quero_despesas', { descricao: 'Combustível', categoria: 'Transporte', valor: 5000, data: '2026-12-01', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, { valor: 6000 });
    const l1 = t.registros.listar(t.admin, 'crm_log_auditoria').itens;
    assert.equal(l1.length, 1);
    assert.equal(l1[0]!.tipo, 'DESPESA_EDITADA');
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, {}, { porServico: true, definir: { status: 'CONTABILIZADA' } });
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, { valor: 6500, motivo_correcao: 'Fatura corrigida' });
    const l2 = t.registros.listar(t.admin, 'crm_log_auditoria').itens.filter((l) => l.tipo === 'DESPESA_CORRIGIDA');
    assert.equal(l2.length, 1);
    assert.match(String(l2[0]!.resumo), /Motivo: Fatura corrigida/);
  } finally { t.fechar(); }
});

test('o gestor só vê auditoria das entidades que pode ler: despesas sim, marketing não', () => {
  const t = ambiente();
  try {
    const i = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'crm_influencers', i.id, { nome: 'Ana Paula' });
    const d = t.registros.criar(t.admin, 'quero_despesas', { descricao: 'Combustível', categoria: 'Transporte', valor: 5000, data: '2026-12-01', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, { valor: 6000 });
    for (const recurso of ['crm_log_auditoria', 'crm_operacoes_controlo']) {
      const entidades = t.registros.listar(t.gestor1, recurso).itens.map((r) => r.entidade);
      assert.deepEqual(entidades, ['Despesa'], recurso);
    }
    assert.equal(t.registros.listar(t.admin, 'crm_log_auditoria').total, 2);
  } finally { t.fechar(); }
});

test('o motivo da correção de despesa guarda-se inteiro mesmo com "]"', () => {
  const t = ambiente();
  try {
    const d = t.registros.criar(t.admin, 'quero_despesas', { descricao: 'Renda', categoria: 'Outros', valor: 5000, data: '2026-12-01', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, {}, { porServico: true, definir: { status: 'CONTABILIZADA' } });
    t.registros.atualizar(t.admin, 'quero_despesas', d.id, { valor: 5500, motivo_correcao: 'Fatura [B] errada' });
    const l = t.registros.listar(t.admin, 'crm_log_auditoria').itens.filter((x) => x.tipo === 'DESPESA_CORRIGIDA');
    assert.equal(l.length, 1);
    assert.match(String(l[0]!.resumo), /Motivo: Fatura \[B\] errada/);
  } finally { t.fechar(); }
});
