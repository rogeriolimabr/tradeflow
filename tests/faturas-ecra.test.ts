// T43o — regras puras do ecrã das faturas de troca.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarFaturas, resumoDeFaturas } from '../src/modulos/campo/faturas-ecra.ts';

test('faturas: por conferir primeiro, anuladas no fim', () => {
  const o = ordenarFaturas([{ id: '1', estado: 'ANULADA' }, { id: '2', estado: 'VALIDA' }, { id: '3', estado: 'EM_REVISAO' }]);
  assert.deepEqual(o.map((f) => f.id), ['3', '2', '1']);
});

test('faturas: no mesmo estado, o dia mais recente e depois o número', () => {
  const o = ordenarFaturas([
    { id: '1', estado: 'VALIDA', data: '2026-12-14', numero_original: 'B' }, { id: '2', estado: 'VALIDA', data: '2026-12-15', numero_original: 'Z' }, { id: '3', estado: 'VALIDA', data: '2026-12-15', numero_original: 'A' },
  ]);
  assert.deepEqual(o.map((f) => f.id), ['3', '2', '1']);
});

test('faturas: o valor só soma as válidas e conta as fotos repetidas', () => {
  assert.deepEqual(resumoDeFaturas([
    { id: '1', estado: 'VALIDA', valor_kz: 1500 }, { id: '2', estado: 'EM_REVISAO', valor_kz: 9000, foto_reutilizada_mesma_fatura: true }, { id: '3', estado: 'ANULADA', valor_kz: 700 }, { id: '4', estado: 'VALIDA', valor_kz: null },
  ]), { porConferir: 1, validas: 2, anuladas: 1, valorValidoKz: 1500, fotosRepetidas: 1 });
});
