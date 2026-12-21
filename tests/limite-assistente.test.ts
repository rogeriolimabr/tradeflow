// T61 — limite diário do assistente (réplica de consumirLimiteAssistente): por utilizador, dia e tipo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { consumirLimite, diaDoUso, validarTipoUso, registoDoTipo, ErroLimiteAssistente, type RegistoUso } from '../src/modulos/quero/limite-assistente.ts';

const AGORA = '2026-12-21T10:00:00.000Z';

test('sem registo conta 1 e restam 2', () => {
  const r = consumirLimite([], 'u1', AGORA, 'PERGUNTA');
  assert.deepEqual(r, { limite: false, restam: 2, dia: '2026-12-21', novoCount: 1 });
});
test('à 3.ª pergunta restam 0; à 4.ª recusa sem contar', () => {
  const regs: RegistoUso[] = [{ user_id: 'u1', dia: '2026-12-21', count: 2 }];
  assert.equal(consumirLimite(regs, 'u1', AGORA, 'PERGUNTA').restam, 0);
  const cheio: RegistoUso[] = [{ user_id: 'u1', dia: '2026-12-21', count: 3 }];
  assert.deepEqual(consumirLimite(cheio, 'u1', AGORA, 'PERGUNTA'), { limite: true, restam: 0, dia: '2026-12-21', novoCount: 3 });
});
test('registo antigo sem tipo conta como PERGUNTA e não como TTS', () => {
  const regs: RegistoUso[] = [{ user_id: 'u1', dia: '2026-12-21', count: 3 }];
  assert.equal(consumirLimite(regs, 'u1', AGORA, 'PERGUNTA').limite, true);
  assert.equal(consumirLimite(regs, 'u1', AGORA, 'TTS').limite, false);
  assert.ok(registoDoTipo(regs, 'u1', '2026-12-21', 'PERGUNTA'));
  assert.equal(registoDoTipo(regs, 'u1', '2026-12-21', 'TTS'), undefined);
});
test('outro utilizador ou outro dia começa do zero', () => {
  const regs: RegistoUso[] = [{ user_id: 'u1', dia: '2026-12-20', count: 3 }, { user_id: 'u2', dia: '2026-12-21', count: 3 }];
  assert.equal(consumirLimite(regs, 'u1', AGORA, 'PERGUNTA').limite, false);
});
test('limite próprio, tipo e data inválidos', () => {
  assert.equal(consumirLimite([], 'u1', AGORA, 'TTS', 0).limite, true);
  assert.throws(() => consumirLimite([], 'u1', AGORA, 'TTS', -1), ErroLimiteAssistente);
  assert.throws(() => validarTipoUso('VOZ'), ErroLimiteAssistente);
  assert.throws(() => diaDoUso('x'), ErroLimiteAssistente);
  assert.equal(validarTipoUso('TTS'), 'TTS');
});
