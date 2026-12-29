// Presença diária do supervisor (PresencaSupervisorCampo / presencaSupervisorCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroCheckOutSupervisor, horaDeLuanda, limparPendencias } from '../src/modulos/campo/presenca-supervisor.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: hora de Luanda, pendências e check-out', () => {
  assert.equal(horaDeLuanda(new Date('2026-12-10T07:05:00Z')), '08:05');
  assert.deepEqual(limparPendencias(JSON.stringify(['  a ', '', 'x'.repeat(400)])).map((p) => p.length), [1, 300]);
  assert.equal(limparPendencias(Array.from({ length: 30 }, (_, i) => `p${i}`)).length, 20);
  assert.deepEqual(limparPendencias('não é json'), []);
  const base = { data: '2026-12-10', hoje: '2026-12-10', checkinEm: '2026-12-10T08:00:00Z', checkoutEm: null };
  assert.equal(erroCheckOutSupervisor(base), null);
  assert.ok(erroCheckOutSupervisor({ ...base, checkinEm: null }));
  assert.ok(erroCheckOutSupervisor({ ...base, hoje: '2026-12-11' }));
  assert.ok(erroCheckOutSupervisor({ ...base, checkoutEm: '2026-12-10T16:00:00Z' }));
});

function cenario() {
  const t = ambiente();
  const rui = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'SUPERVISOR' });
  const sup = { id: 'u-s1', nome: 'Sup 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id, colaborador_id: String(rui.id) };
  return { t, rui, sup };
}

test('trava: check-in com hora, dia e nome do servidor, em nome próprio; um por dia', () => {
  const { t, rui, sup } = cenario();
  try {
    const outro = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Outro', funcao: 'SUPERVISOR' });
    const p = t.registros.criar(sup, 'presencas_supervisor_campo', { colaborador_id: outro.id, data: '2020-01-01', checkin_hora: '01:00', colaborador_nome: 'X', checkin_loja: 'Loja A', checkout_em: '2020-01-01T10:00:00Z' });
    assert.equal(p.colaborador_id, rui.id);
    assert.equal(p.colaborador_nome, 'Rui');
    assert.notEqual(p.data, '2020-01-01');
    assert.match(String(p.checkin_hora), /^\d\d:\d\d$/);
    assert.equal(p.checkin_loja, 'Loja A');
    assert.equal(p.checkout_em, null);
    assert.ok(erroDe(() => t.registros.criar(sup, 'presencas_supervisor_campo', {})).detalhes?.erros?.data);
  } finally { t.fechar(); }
});

test('trava: check-out uma só vez, com pendências limpas; depois fecha-se', () => {
  const { t, sup } = cenario();
  try {
    const p = t.registros.criar(sup, 'presencas_supervisor_campo', {});
    t.registros.atualizar(sup, 'presencas_supervisor_campo', String(p.id), { checkout_loja: 'Loja B', pendencias_json: JSON.stringify(['  falta stock ', '']), observacoes: 'ok' });
    const f = t.registros.executarAcao(sup, 'presencas_supervisor_campo', String(p.id), 'check_out') as { checkout_em?: string; checkout_hora?: string; pendencias_json?: string; checkout_loja?: string };
    assert.ok(f.checkout_em);
    assert.match(String(f.checkout_hora), /^\d\d:\d\d$/);
    assert.deepEqual(JSON.parse(String(f.pendencias_json)), ['falta stock']);
    assert.equal(f.checkout_loja, 'Loja B');
    assert.ok(erroDe(() => t.registros.executarAcao(sup, 'presencas_supervisor_campo', String(p.id), 'check_out')).status >= 400);
    t.registros.atualizar(sup, 'presencas_supervisor_campo', String(p.id), { checkout_loja: 'Outra', checkout_em: null }); // depois do fecho nada muda
    const l = t.registros.obter(sup, 'presencas_supervisor_campo', String(p.id)) as { checkout_loja?: string; checkout_em?: string };
    assert.equal(l.checkout_loja, 'Loja B');
    assert.ok(l.checkout_em);
    assert.ok(erroDe(() => t.registros.arquivar(sup, 'presencas_supervisor_campo', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: o promotor não tem este recurso e outra empresa não o vê', () => {
  const { t, sup } = cenario();
  try {
    const p = t.registros.criar(sup, 'presencas_supervisor_campo', {});
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'presencas_supervisor_campo', {})).status >= 400);
    const f2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.obter(f2, 'presencas_supervisor_campo', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: um supervisor não altera nem fecha a presença de outro; a gestão pode; a gestão não duplica o dia', () => {
  const { t, sup } = cenario();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'SUPERVISOR' });
    const sup2 = { id: 'u-s2', nome: 'Sup 2', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id, colaborador_id: String(ana.id) };
    const p = t.registros.criar(sup, 'presencas_supervisor_campo', {});
    assert.equal(erroDe(() => t.registros.atualizar(sup2, 'presencas_supervisor_campo', String(p.id), { observacoes: 'x' })).status, 403);
    assert.equal(erroDe(() => t.registros.executarAcao(sup2, 'presencas_supervisor_campo', String(p.id), 'check_out')).status, 403);
    const f = t.registros.executarAcao(t.gestor1, 'presencas_supervisor_campo', String(p.id), 'check_out') as { checkout_em?: string };
    assert.ok(f.checkout_em);
    const q = t.registros.criar(t.gestor1, 'presencas_supervisor_campo', { colaborador_id: ana.id });
    assert.equal(q.colaborador_id, ana.id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'presencas_supervisor_campo', { colaborador_id: ana.id })).detalhes?.erros?.data);
  } finally { t.fechar(); }
});

test('trava: sem ficha ligada, o supervisor não cria presença de outra pessoa; o admin não duplica o dia', () => {
  const { t, rui } = cenario();
  try {
    const semFicha = { id: 'u-s3', nome: 'Sup 3', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.registros.criar(semFicha, 'presencas_supervisor_campo', { colaborador_id: rui.id })).detalhes?.erros?.colaborador_id);
    const a = t.registros.criar(t.admin, 'presencas_supervisor_campo', { colaborador_id: rui.id, empresa_id: t.emp1.id });
    assert.equal(a.colaborador_id, rui.id);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'presencas_supervisor_campo', { colaborador_id: rui.id, empresa_id: t.emp1.id })).detalhes?.erros?.data);
  } finally { t.fechar(); }
});
