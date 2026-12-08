// Presença por ação (RegistroPresencaAcao / presencaAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroForcarFecho, erroHoraCheckout, erroMotivoSaida, estadoCheckout } from '../src/modulos/campo/presenca-acao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(alocar = true) {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  if (alocar) t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('regras puras: motivo, hora, forçar e estado do check-out', () => {
  assert.ok(erroMotivoSaida('abc'));
  assert.equal(erroMotivoSaida('doente hoje'), null);
  assert.ok(erroHoraCheckout(null, '2026-12-08T10:00:00Z'));
  assert.ok(erroHoraCheckout('2026-12-08T10:00:00Z', '2026-12-08T09:00:00Z'));
  assert.equal(erroHoraCheckout('2026-12-08T08:00:00Z', '2026-12-08T09:00:00Z'), null);
  assert.ok(erroForcarFecho(false, 'x'));
  assert.ok(erroForcarFecho(true, '  '));
  assert.equal(erroForcarFecho(true, 'Fechado a pedido'), null);
  assert.equal(estadoCheckout({ forcar: true, comPendencias: true }), 'INCOMPLETO');
  assert.equal(estadoCheckout({ forcar: false, comPendencias: true }), 'SAIU_SEM_CONCLUIR');
  assert.equal(estadoCheckout({ forcar: false, comPendencias: false }), 'CONCLUIDO');
});

test('trava: check-in só com vínculo ativo; hora, estado e nomes do servidor; um por ação, pessoa e dia', () => {
  const sem = cenario(false);
  try { assert.ok(erroDe(() => sem.t.registros.criar(sem.promotor, 'presencas_acao', { acao_id: sem.acao.id })).detalhes?.erros?.colaborador_id); } finally { sem.t.fechar(); }
  const { t, acao, ana, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, status: 'CONCLUIDO', checkin_em: '2020-01-01T00:00:00Z', colaborador_nome: 'X', checkin_lat: -8.8, checkin_lng: 13.2 });
    assert.equal(p.status, 'CHECKIN');
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.notEqual(p.checkin_em, '2020-01-01T00:00:00Z');
    assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'presencas_acao', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: check-out conclui uma só vez; sair mesmo assim fica com pendências; sair sem concluir exige motivo', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'sair_sem_concluir')).status >= 400);
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { motivo_saida: 'Loja fechada', status: 'CONCLUIDO' });
    assert.equal(t.registros.obter(promotor, 'presencas_acao', String(p.id)).status, 'CHECKIN');
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'sair_com_pendencias');
    const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIU_SEM_CONCLUIR');
    assert.equal(f.checkout_com_pendencias, true);
    assert.ok(f.checkout_em);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout')).status >= 400);
    const q = cenario();
    try {
      const p2 = q.t.registros.criar(q.promotor, 'presencas_acao', { acao_id: q.acao.id });
      q.t.registros.executarAcao(q.promotor, 'presencas_acao', String(p2.id), 'checkout');
      assert.equal(q.t.registros.obter(q.promotor, 'presencas_acao', String(p2.id)).status, 'CONCLUIDO');
    } finally { q.t.fechar(); }
  } finally { t.fechar(); }
});

test('trava: só a supervisão força o fecho, com justificação; fica carimbado', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { justificativa_fecho: 'Eu fecho' });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'forcar_fecho')).status >= 400);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'forcar_fecho')).status >= 400); // sem justificação
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { justificativa_fecho: 'Sem rede, fechado pela supervisão' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'forcar_fecho');
    const f = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'INCOMPLETO');
    assert.equal(f.forcado_por_nome, 'Gestor 1');
  } finally { t.fechar(); }
});

test('trava: aprovar a saída antecipada fecha a presença em causa', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const a = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08', tipo: 'SAIDA_ANTECIPADA', visita_id: String(p.id), motivo: 'Filho doente' });
    t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(a.id), 'aprovar');
    const f = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIDA_ANTECIPADA');
    assert.equal(f.saida_antecipada, true);
    assert.equal(f.motivo_saida, 'Filho doente');
    assert.equal(f.autorizado_por_nome, 'Gestor 1');
  } finally { t.fechar(); }
});
