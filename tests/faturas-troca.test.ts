// Faturas de troca (FaturaTroca do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { avaliarFotoFatura, chaveNumeroFatura, normalizarNumeroFatura, transicaoFaturaPermitida } from '../src/modulos/campo/fatura-troca.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('número da fatura: normalizado e chave de duplicidade', () => {
  assert.equal(normalizarNumeroFatura(' fr 00-123/4.5 '), 'FR001234' + '5');
  assert.equal(chaveNumeroFatura('00123'), '123');
  assert.equal(chaveNumeroFatura('12-3'), '123');
  assert.equal(chaveNumeroFatura('000'), '0');
  assert.equal(normalizarNumeroFatura(null), '');
});

test('foto repetida e transições do estado', () => {
  const f = { numero_match: '1', foto_hash: 'h', loja_nome: 'A', data_fatura: '2026-12-01' };
  assert.equal(avaliarFotoFatura(f, []), 'LIVRE');
  assert.equal(avaliarFotoFatura({ ...f, foto_hash: '' }, [f]), 'LIVRE');
  assert.equal(avaliarFotoFatura(f, [f]), 'REUTILIZADA_MESMA_FATURA');
  assert.equal(avaliarFotoFatura({ ...f, numero_match: '2' }, [f]), 'REUTILIZADA_OUTRA_FATURA');
  assert.ok(transicaoFaturaPermitida('EM_REVISAO', 'VALIDA'));
  assert.ok(transicaoFaturaPermitida('VALIDA', 'ANULADA'));
  assert.ok(!transicaoFaturaPermitida('VALIDA', 'EM_REVISAO'));
  assert.ok(!transicaoFaturaPermitida('ANULADA', 'VALIDA'));
});

test('trava: nasce em revisão com dados do servidor; foto de outra fatura 409; só a supervisão decide', () => {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Cowbell 30' });
  const base = { acao_id: acao.id, loja_nome: 'Loja A', data_fatura: '2026-12-01', foto_hash: 'abc' };
  const f = t.registros.criar(t.promotor1, 'faturas_troca', { ...base, numero_original: '00-123', estado: 'VALIDA', conferido_por_nome: 'X', user_id: 'outro' });
  assert.equal(f.estado, 'EM_REVISAO');
  assert.equal(f.numero_normalizado, '00123');
  assert.equal(f.numero_match, '123');
  assert.equal(f.acao_nome, 'Cowbell 30');
  assert.notEqual(f.user_id, 'outro');
  assert.equal(f.conferido_por_nome, null);
  const mesma = t.registros.criar(t.promotor1, 'faturas_troca', { ...base, numero_original: '123' });
  assert.equal(mesma.foto_reutilizada_mesma_fatura, true);
  assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'faturas_troca', { ...base, numero_original: '999' })).status, 409);
  assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'faturas_troca', String(f.id), { estado: 'VALIDA' })).status, 403);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { estado: 'ANULADA' })).detalhes?.erros?.motivo_revisao);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { numero_original: '5' })).detalhes?.erros?.numero_original);
  const v = t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { estado: 'VALIDA' });
  assert.equal(v.estado, 'VALIDA');
  assert.ok(v.conferido_por_id && v.conferido_em);
  const an = t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { estado: 'ANULADA', motivo_revisao: 'Fatura ilegível' });
  assert.equal(an.estado, 'ANULADA');
  assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { estado: 'VALIDA' })).status, 422);
});
