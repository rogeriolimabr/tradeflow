// Retorno de mercadoria recusada (T57): uma verificação por trava do Base44 (entregaOlive / oliveRececao).
import test from 'node:test';
import assert from 'node:assert/strict';
import { emFaltaReceber, repartirPorCondicao, planearRececao, planearInspecao, podeLibertarQuarentena, planearLiberacao, validarAtribuicaoTransporte } from '../src/modulos/kubuka/retorno-mercadoria.ts';

const ob = (extra = {}) => ({ quantidade: 10, ...extra });
const erro = (r: { ok: boolean }) => (r.ok ? null : (r as { ok: false; codigo: number }).codigo);

test('falta receber nunca é negativa; condição obrigatória; só conforme é disponibilizada', () => {
  assert.equal(emFaltaReceber(10, 12), 0);
  assert.equal(emFaltaReceber(10, 4), 6);
  assert.ok(repartirPorCondicao('', 3).erro);
  assert.deepEqual(repartirPorCondicao('conforme', 3), { erro: '', disponibilizada: 3, retida: 0 });
  assert.deepEqual(repartirPorCondicao('DANIFICADA', 3), { erro: '', disponibilizada: 0, retida: 3 });
});

test('receção conforme gera movimento; danificada fica retida e abre alerta; parcial depois total', () => {
  const a = planearRececao(ob(), 4, 'CONFORME');
  assert.ok(a.ok);
  if (a.ok) { assert.equal(a.valor.movimento_stock, 4); assert.equal(a.valor.status, 'RECEBIDA_PARCIAL'); assert.equal(a.valor.condicao, 'CONFORME'); }
  const b = planearRececao(ob({ quantidade_recebida: 4, quantidade_disponibilizada_un: 4 }), 6, 'DANIFICADA');
  assert.ok(b.ok);
  if (b.ok) { assert.equal(b.valor.movimento_stock, 0); assert.equal(b.valor.quantidade_retida_un, 6); assert.equal(b.valor.status, 'RECEBIDA'); assert.equal(b.valor.condicao, 'MISTA'); assert.ok(b.valor.alerta_quarentena); }
});

test('não há dupla receção, nem mais do que falta, nem receção de anulada, nem quantidade 0', () => {
  assert.equal(erro(planearRececao(ob({ quantidade_recebida: 10 }), 1, 'CONFORME')), 409);
  assert.equal(erro(planearRececao(ob({ quantidade_recebida: 8 }), 3, 'CONFORME')), 409);
  assert.equal(erro(planearRececao(ob({ status: 'ANULADA' }), 1, 'CONFORME')), 409);
  assert.equal(erro(planearRececao(ob(), 0, 'CONFORME')), 409);
  assert.equal(erro(planearRececao(ob(), 1, 'XPTO')), 409);
});

test('responsável pelo transporte em falta mantém a pendência', () => {
  const r = planearRececao(ob(), 1, 'CONFORME');
  assert.ok(r.ok && r.valor.responsabilidade_status === 'POR_ATRIBUIR');
  const s = planearRececao(ob(), 1, 'CONFORME', 'u1');
  assert.ok(s.ok && s.valor.responsabilidade_status === 'ATRIBUIDA');
});

test('atribuir transporte: só ADMIN/GESTOR, motivo ≥ 5, responsável ativo', () => {
  assert.equal(erro(validarAtribuicaoTransporte('SUPERVISOR', 'motivo ok', true)), 403);
  assert.equal(erro(validarAtribuicaoTransporte('GESTOR', 'abc', true)), 400);
  assert.equal(erro(validarAtribuicaoTransporte('GESTOR', 'motivo ok', false)), 400);
  assert.ok(validarAtribuicaoTransporte('ADMIN', 'motivo ok', true).ok);
});

test('inspeção: perfil, condição válida, só com retida, conforme limitado à retida', () => {
  const o = ob({ quantidade_retida_un: 5 });
  assert.equal(erro(planearInspecao(o, 'PROMOTOR', 'CONFORME', 1)), 403);
  assert.equal(erro(planearInspecao(o, 'ARMAZEM', 'BOA', 1)), 400);
  assert.equal(erro(planearInspecao(ob(), 'ARMAZEM', 'CONFORME', 1)), 409);
  assert.equal(erro(planearInspecao(ob({ quantidade_retida_un: 5, status: 'ANULADA' }), 'ARMAZEM', 'CONFORME', 1)), 409);
  const r = planearInspecao(o, 'ARMAZEM', 'mista', 99);
  assert.ok(r.ok && r.valor.quantidade_conforme_inspecionada === 5 && r.valor.condicao_inspecionada === 'MISTA');
});

const inspecionada = (extra = {}) => ob({ ambiente: 'teste', quantidade_retida_un: 5, quantidade_conforme_inspecionada: 4, condicao_inspecionada: 'CONFORME', inspecionada_em: '2026-12-08T10:00:00Z', inspetor_user_id: 'insp', ...extra });

test('libertar exige inspeção prévia e conforme; inspetor não liberta (nem admin); sem nada por libertar', () => {
  assert.match(podeLibertarQuarentena(ob({ quantidade_retida_un: 5 }), 'g').erros[0] ?? '', /inspeção prévia/);
  assert.match(podeLibertarQuarentena(inspecionada({ condicao_inspecionada: 'DANIFICADA' }), 'g').erros[0] ?? '', /não confirmou/);
  assert.match(podeLibertarQuarentena(inspecionada(), 'insp').erros[0] ?? '', /Separação de funções/);
  assert.equal(erro(planearLiberacao(inspecionada(), 'ADMIN', 'insp', [1])), 409);
  assert.match(podeLibertarQuarentena(inspecionada({ quantidade_liberada_un: 4 }), 'g').erros[0] ?? '', /por libertar/);
  assert.equal(podeLibertarQuarentena(inspecionada(), 'g').liberavel, 4);
});

test('libertação: perfil autorizante, quantidades válidas e dentro do conforme; bloqueada em dados reais; atualiza saldos', () => {
  assert.equal(erro(planearLiberacao(inspecionada(), 'ARMAZEM', 'g', [1])), 403);
  assert.equal(erro(planearLiberacao(inspecionada(), 'GESTOR', 'g', [])), 400);
  assert.equal(erro(planearLiberacao(inspecionada({ ambiente: 'real' }), 'GESTOR', 'g', [1])), 423);
  assert.equal(erro(planearLiberacao(inspecionada(), 'GESTOR', 'g', [5])), 409);
  assert.equal(erro(planearLiberacao(inspecionada(), 'GESTOR', 'g', [0])), 409);
  assert.equal(erro(planearLiberacao(inspecionada(), 'GESTOR', 'g', [3, 3])), 409); // a soma também conta
  const r = planearLiberacao(inspecionada({ quantidade_disponibilizada_un: 5 }), 'GESTOR', 'g', [1, 2]);
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.valor.liberada, 3); assert.equal(r.valor.quantidade_retida_un, 2); assert.equal(r.valor.quantidade_disponibilizada_un, 8); assert.equal(r.valor.quantidade_liberada_un, 3); assert.equal(r.valor.condicao, 'MISTA'); }
  const t = planearLiberacao(inspecionada({ quantidade_conforme_inspecionada: 5 }), 'GESTOR', 'g', [5]);
  assert.ok(t.ok && t.valor.condicao === 'CONFORME' && t.valor.quantidade_retida_un === 0);
});
