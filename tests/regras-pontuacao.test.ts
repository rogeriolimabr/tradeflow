// T42w — regra de pontuação do campo (RegraPontuacaoCampo): recurso, travas e escolha da regra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { REGRA_PADRAO, regraDaAcao } from '../src/modulos/campo/regras-pontuacao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: ação > empresa > padrão, mais recente, campo em falta fica padrão', () => {
  assert.deepEqual(regraDaAcao([], 'a1'), REGRA_PADRAO);
  const regras = [
    { id: 'e', acao_id: null, pontos_checkin: 10, atualizado_em: '2026-12-01' },
    { id: 'x', acao_id: 'a1', pontos_checkin: 20, ativo: false },
    { id: 'a', acao_id: 'a1', pontos_checkin: 30, bonus_dia_completo: 9, atualizado_em: '2026-12-02' },
    { id: 'a0', acao_id: 'a1', pontos_checkin: 99, atualizado_em: '2026-11-01' },
    { id: 'o', acao_id: 'a2', pontos_checkin: 77 },
  ];
  const a1 = regraDaAcao(regras, 'a1');
  assert.equal(a1.pontos_checkin, 30); assert.equal(a1.bonus_dia_completo, 9); assert.equal(a1.pontos_checkout, 5);
  assert.equal(regraDaAcao(regras, 'a3').pontos_checkin, 10); // sem regra da ação: vale a da empresa
  assert.equal(regraDaAcao([{ pontos_checkin: 'abc' }], '').pontos_checkin, 5);
});

test('trava: regra de pontuação — só a gestão grava, pontos 0..1000, uma ativa por ação, não se apaga', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: ' ' })).detalhes?.erros?.nome);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'X', pontos_checkin: -1 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'X', pontos_checkin: 5000 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'X', acao_id: 'nao-existe' })).detalhes?.erros?.acao_id);
    const r = t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: ' Natal ', acao_id: acao.id, pontos_checkin: 10 });
    assert.equal(r.nome, 'Natal'); assert.equal(r.pontos_checkout, 5); assert.equal(r.atualizado_por_nome, 'Gestor 1'); assert.ok(r.atualizado_em);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Outra', acao_id: acao.id })).detalhes?.erros?.acao_id);
    const emp = t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Empresa' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Empresa 2' })).detalhes?.erros?.acao_id);
    t.registros.atualizar(t.gestor1, 'regras_pontuacao_campo', emp.id, { ativo: false });
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Empresa 2' }); // a anterior ficou inativa
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'regras_pontuacao_campo', r.id)).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'regras_pontuacao_campo', { nome: 'P' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: check-in, check-out e bónus usam a regra da ação; sem regra, os valores padrão', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Natal', acao_id: acao.id, pontos_checkin: 11, pontos_checkout: 12 });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    for (const a of [acao, outra]) t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: a.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const eventos = (acaoId: string) => t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id && e.acao_id === acaoId).map((e) => [e.tipo, e.pontos]);
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.criar(promotor, 'presencas_acao', { acao_id: outra.id });
    const fim = Date.now() + 5; while (Date.now() < fim) { /* espera */ }
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    assert.deepEqual(eventos(String(acao.id)).sort(), [['OPERACAO_CHECKIN', 11], ['OPERACAO_CHECKOUT', 12]]);
    assert.deepEqual(eventos(String(outra.id)), [['OPERACAO_CHECKIN', 5]]);
  } finally { t.fechar(); }
});
