import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertasAbertos, alertasFechados, resumirAlertas, type AlertaEcra } from '../src/modulos/kubuka/alertas-ecra.ts';

const a = (id: string, extra: Partial<AlertaEcra> = {}): AlertaEcra => ({ id, titulo: id, tipo: 'RUPTURA_STOCK', gravidade: 'MEDIA', status: 'NOVO', criado_em: '2026-12-15T10:00:00Z', ...extra });

test('alertas: resumo só conta abertos e ignora arquivados', () => {
  const r = resumirAlertas([a('1'), a('2', { status: 'LIDO', gravidade: 'ALTA' }), a('3', { tipo: 'QUARENTENA_PENDENTE' }), a('4', { status: 'RESOLVIDO' }), a('5', { arquivado: true })]);
  assert.deepEqual(r, { abertos: 3, novos: 2, altos: 1, rupturas: 2, quarentenas: 1 });
});

test('alertas: abertos por gravidade e depois mais recentes; fechados limitados', () => {
  const l = alertasAbertos([a('b', { criado_em: '2026-12-14T00:00:00Z' }), a('c', { gravidade: 'ALTA', criado_em: '2026-12-01T00:00:00Z' }), a('d', { criado_em: '2026-12-15T12:00:00Z' }), a('e', { gravidade: null }), a('f', { status: 'TRATADO' })]);
  assert.deepEqual(l.map((x) => x.id), ['c', 'd', 'b', 'e']);
  const f = alertasFechados([a('1', { status: 'TRATADO', criado_em: '2026-12-01' }), a('2', { status: 'RESOLVIDO', criado_em: '2026-12-05' }), a('3'), a('4', { status: 'RESOLVIDO', arquivado: true })], 1);
  assert.deepEqual(f.map((x) => x.id), ['2']);
});
