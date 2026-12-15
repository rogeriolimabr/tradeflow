import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observacaoVigente, observacoesOrdenadas, resumirInteligencia, type ObservacaoEcra } from '../src/modulos/crm/inteligencia-ecra.ts';

const agora = new Date('2026-12-15T10:00:00Z');
const o = (id: string, extra: Partial<ObservacaoEcra> = {}): ObservacaoEcra => ({ id, produto_concorrente: `P${id}`, status: 'ATIVO', data_expira: '2027-01-10T00:00:00Z', ...extra });

test('inteligência: só vigentes (ativas, não arquivadas, não expiradas)', () => {
  assert.equal(observacaoVigente(o('1'), agora), true);
  assert.equal(observacaoVigente(o('2', { status: 'ARQUIVADO' }), agora), false);
  assert.equal(observacaoVigente(o('3', { arquivado: true }), agora), false);
  assert.equal(observacaoVigente(o('4', { data_expira: '2026-12-01T00:00:00Z' }), agora), false);
  assert.equal(observacaoVigente(o('5', { data_expira: null }), agora), true);
});

test('inteligência: ordem do impacto mais grave ao menos grave, desempate por diferença de preço e ordem recebida', () => {
  const r = observacoesOrdenadas([o('a', { impacto: 'BAIXO' }), o('b', { impacto: 'CRITICO', diferenca_preco_pct: 5 }), o('c', { impacto: 'CRITICO', diferenca_preco_pct: 30 }), o('d'), o('e', { impacto: 'ALTO' }), o('f', { status: 'ARQUIVADO', impacto: 'CRITICO' })], agora);
  assert.deepEqual(r.map((x) => x.id), ['c', 'b', 'e', 'a', 'd']);
});

test('inteligência: resumo com contagens sobre as vigentes', () => {
  const s = resumirInteligencia([
    o('1', { impacto: 'ALTO', diferenca_preco_pct: 12, promocao: 'CONFIRMADA', ponto_extra: true }),
    o('2', { impacto: 'ALTO', diferenca_preco_pct: -3, promocao: 'SEM_PROMOCAO', ruptura: true }),
    o('3', { impacto: 'CRITICO', promocao: 'POSSIVEL' }),
    o('4', { impacto: 'CRITICO', status: 'ARQUIVADO', ruptura: true }),
  ], agora);
  assert.equal(s.total, 3);
  assert.deepEqual(s.porImpacto, [{ impacto: 'CRITICO', total: 1 }, { impacto: 'ALTO', total: 2 }]);
  assert.deepEqual([s.maisBaratos, s.comPromocao, s.rupturas, s.pontosExtra], [1, 2, 1, 1]);
});
