import { test } from 'node:test';
import assert from 'node:assert/strict';
import './ajuda.js';
import { planearFinalistas } from '../src/modulos/organizacao/recursos/campanhas.ts';
import { acoesParticipacao, alteracoesFinalistas, motivoDesclassificacao, participacoesGestao } from '../src/modulos/organizacao/finalistas-ecra.ts';

const p = (id: string, votos: number, status = 'RECEBIDA', extra = {}) => ({ id, votos, status, ...extra });

test('finalistas: top 3 sem desclassificadas; só o que muda; vencedor intacto', () => {
  const r = alteracoesFinalistas('VIDEO_DICA_OURO', [p('a', 9), p('b', 8, 'FINALISTA'), p('c', 7), p('d', 6, 'FINALISTA'), p('x', 99, 'DESCLASSIFICADA'), p('z', 1, 'RECEBIDA', { arquivado: true })]);
  assert.deepEqual(r.alteracoes, [{ id: 'a', status: 'FINALISTA' }, { id: 'c', status: 'FINALISTA' }, { id: 'd', status: 'RECEBIDA' }]);
  const v = alteracoesFinalistas('VIDEO_DICA_OURO', [p('a', 1, 'VENCEDOR'), p('b', 9), p('c', 8), p('d', 7), p('e', 6, 'FINALISTA')]);
  assert.deepEqual(v.alteracoes, [{ id: 'b', status: 'FINALISTA' }, { id: 'c', status: 'FINALISTA' }, { id: 'd', status: 'FINALISTA' }, { id: 'e', status: 'RECEBIDA' }]);
});

test('finalistas: só campanhas de vídeo', () => {
  const r = alteracoesFinalistas('MAIS_ATIVO', [p('a', 1)]);
  assert.equal(r.alteracoes.length, 0);
  assert.match(r.erro ?? '', /vídeo/);
});

test('ações por estado', () => {
  assert.deepEqual(acoesParticipacao('RECEBIDA', false), ['finalista', 'desclassificar']);
  assert.deepEqual(acoesParticipacao('FINALISTA', false), ['vencedor', 'recebida', 'desclassificar']);
  assert.deepEqual(acoesParticipacao('VENCEDOR', false), ['premio', 'desclassificar']);
  assert.deepEqual(acoesParticipacao('VENCEDOR', true), ['desclassificar']);
  assert.deepEqual(acoesParticipacao('DESCLASSIFICADA', false), []);
});

test('motivo de desclassificação e ordem da gestão', () => {
  assert.equal(motivoDesclassificacao('  abc ').ok, false);
  assert.deepEqual(motivoDesclassificacao(' vídeo copiado '), { ok: true, motivo: 'vídeo copiado' });
  assert.deepEqual(participacoesGestao([p('d', 99, 'DESCLASSIFICADA'), p('a', 1), p('b', 5), p('z', 9, 'RECEBIDA', { arquivado: true })]).map((x) => x.id), ['b', 'a', 'd']);
});

test('coincide com planearFinalistas do servidor', () => {
  const partes = [p('a', 5), p('b', 5, 'FINALISTA'), p('c', 4), p('d', 3), p('e', 2, 'DESCLASSIFICADA')];
  const plano = planearFinalistas('VIDEO_DICA_OURO', partes);
  const r = alteracoesFinalistas('VIDEO_DICA_OURO', partes).alteracoes;
  assert.deepEqual(r.filter((x) => x.status === 'FINALISTA').map((x) => x.id), plano.finalistas.filter((id) => id !== 'b'));
  assert.deepEqual(r.filter((x) => x.status === 'RECEBIDA').map((x) => x.id), plano.recebidas.filter((id) => id === 'b'));
});
