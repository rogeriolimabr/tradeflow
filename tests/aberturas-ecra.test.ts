import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avancoAbertura, ordenarAberturas, resumirAberturas, type AberturaEcra } from '../src/modulos/kubuka/aberturas-ecra.ts';

const ab = (id: string, extra: Partial<AberturaEcra> = {}): AberturaEcra => ({ id, lote_id: `ABERT-${id}`, data_referencia: '2026-12-01', total_un: 100, status: 'NAO_APLICADO', ...extra });

test('aberturas: resumo por estado; unidades só dos aplicados que não são de teste', () => {
  const r = resumirAberturas([ab('1'), ab('2', { status: 'CONCLUIDA', total_un: '250' }), ab('3', { status: 'CONCLUIDA', is_teste: true, total_un: 999 }), ab('4', { status: 'FALHADA' }), ab('5', { arquivado: true })]);
  assert.deepEqual(r, { lotes: 4, porAplicar: 1, aplicados: 2, comFalha: 1, unidadesAplicadas: 250 });
});

test('aberturas: por aplicar primeiro, depois data mais recente; avanço das linhas', () => {
  const l = ordenarAberturas([ab('a', { status: 'CONCLUIDA', data_referencia: '2026-12-10' }), ab('b', { data_referencia: '2026-11-01' }), ab('c', { status: 'CONCLUIDA', data_referencia: '2026-12-12' }), ab('d', { arquivado: true })]);
  assert.deepEqual(l.map((x) => x.id), ['b', 'c', 'a']);
  assert.equal(avancoAbertura({ linhas_total: 5, linhas_aplicadas: '3' }), '3/5');
  assert.equal(avancoAbertura({ linhas_total: null, linhas_aplicadas: 2 }), '—');
});
