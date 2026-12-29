// «O meu dia» e «dias anteriores» da supervisão (meu_dia/dias_anteriores do Base44): regras puras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pendenciasDoMeuDia, resumoDiaAnterior, trintaDiasAnteriores } from '../src/modulos/campo/presenca-supervisor.ts';

test('meu dia: pendências na ordem do Base44', () => {
  const zero = { lojasPorVisitar: 0, atividadesPendentes: 0, faturasEmRevisao: 0 };
  assert.deepEqual(pendenciasDoMeuDia({ checkinEm: null, checkoutEm: null, ...zero }), ['Sem check-in registado']);
  assert.deepEqual(pendenciasDoMeuDia({ checkinEm: 'x', checkoutEm: null, ...zero }), ['Sem check-out']);
  assert.deepEqual(pendenciasDoMeuDia({ checkinEm: 'x', checkoutEm: 'y', ...zero }), []);
  assert.deepEqual(pendenciasDoMeuDia({ checkinEm: 'x', checkoutEm: null, lojasPorVisitar: 2, atividadesPendentes: 1, faturasEmRevisao: 3 }),
    ['Sem check-out', '2 loja(s) por visitar', '1 atividade(s) do roteiro por concluir', '3 fatura(s) em revisão']);
});

test('dias anteriores: 30 dias sem hoje e só dias com atividade', () => {
  const d = trintaDiasAnteriores('2026-03-02');
  assert.equal(d.length, 30);
  assert.deepEqual([d[0], d[1], d[29]], ['2026-03-01', '2026-02-28', '2026-01-31']);
  assert.deepEqual(trintaDiasAnteriores('lixo'), []);
  const vazio = { data: '2026-03-01', presenca: null, lojasVisitadas: [], lojasFalhadas: ['A'], atividadesConcluidas: 0, atividadesTotal: 3 };
  assert.equal(resumoDiaAnterior(vazio), null);
  const r = resumoDiaAnterior({ ...vazio, presenca: { checkin_em: 't', checkin_hora: '08:00', checkout_hora: '16:00', checkin_loja: 'A', pendencias_json: '["x"," "]' }, lojasVisitadas: ['B'] });
  assert.deepEqual([r?.entrada, r?.saida, r?.lojas_visitadas, r?.lojas_falhadas, r?.pendencias], ['08:00', '16:00', ['B'], ['A'], ['x']]);
  assert.ok(resumoDiaAnterior({ ...vazio, atividadesConcluidas: 1 }));
});
