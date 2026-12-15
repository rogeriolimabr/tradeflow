import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corpoPrever, lerLimite, montarCancelamentoLote, montarReconciliacao, resumoLote } from '../src/modulos/quero/anulacoes-ecra.ts';

test('anulações: limite vazio usa 6, só inteiros de 1 a 20', () => {
  assert.equal(lerLimite(''), 6);
  assert.equal(lerLimite(' 20 '), 20);
  for (const t of ['0', '21', '2,5', 'x', '-1']) assert.equal(lerLimite(t), null);
});

test('anulações: lote exige motivo de 5 letras e monta o corpo com o mesmo request_id', () => {
  assert.equal(montarCancelamentoLote({ ambiente_teste: false, motivo: ' abc ', limite: '', request_id: 'L:1' }).ok, false);
  assert.equal(montarCancelamentoLote({ ambiente_teste: false, motivo: 'erro de carga', limite: '99', request_id: 'L:1' }).ok, false);
  const r = montarCancelamentoLote({ ambiente_teste: true, motivo: '  erro de carga ', limite: '10', request_id: 'L:1' });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.corpo, { modo: 'lote', ambiente_teste: true, motivo: 'erro de carga', request_id: 'L:1', limite: 10 });
});

test('anulações: reconciliação e pré-visualização; resumo pede para repetir quando há restantes', () => {
  assert.equal(montarReconciliacao({ ambiente_teste: false, motivo: 'abc', request_id: 'R:1' }).ok, false);
  const r = montarReconciliacao({ ambiente_teste: false, motivo: 'reclassificar', request_id: 'R:1' });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.corpo.modo, 'executar');
  assert.deepEqual(corpoPrever(true), { modo: 'prever', ambiente_teste: true });
  assert.equal(resumoLote({ resumo: { canceladas: 6, nao_elegiveis: 1, falhadas: 0 }, restantes: 4 }), '6 cancelada(s), 1 já não elegível(is). Faltam 4: repita para continuar.');
  assert.equal(resumoLote({ resumo: { canceladas: 2 }, restantes: 0 }), '2 cancelada(s).');
});
