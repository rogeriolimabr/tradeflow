// T42w — regras puras do ecrã das regras de pontuação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambitoDaRegra, ordenarRegras, resumoDaRegra } from '../src/modulos/campo/regras-pontuacao-ecra.ts';

test('regras de pontuação: ativas primeiro, empresa antes de ação, resumo com padrão e âmbito', () => {
  const r = ordenarRegras([{ id: '1', nome: 'B', acao_id: 'a' }, { id: '2', nome: 'Z', ativo: false }, { id: '3', nome: 'C' }, { id: '4', nome: 'A', acao_id: 'a' }]);
  assert.deepEqual(r.map((x) => x.id), ['3', '4', '1', '2']);
  assert.equal(resumoDaRegra({ id: 'x', pontos_checkin: 10 }), 'Check-in 10 (+3 pontual) · check-out 5 (+2) · atividade 2 · substituição 5 · dia completo +5 · quiz até 20');
  assert.equal(ambitoDaRegra({ id: 'x' }), 'Toda a empresa');
  assert.equal(ambitoDaRegra({ id: 'x', acao_id: 'a1' }, () => 'Natal'), 'Natal');
  assert.equal(ambitoDaRegra({ id: 'x', acao_id: 'a1' }), 'a1');
});
