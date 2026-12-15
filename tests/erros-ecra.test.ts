// T50m — regras puras do ecrã dos erros do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarErrosCampo, resumoDeErrosCampo } from '../src/modulos/campo/erros-ecra.ts';

const dados = [
  { id: '1', resolvido: true, tipo_erro: 'SISTEMA', data_hora: '2026-12-05T10:00' },
  { id: '2', resolvido: false, tipo_erro: 'USUARIO', data_hora: '2026-12-04T10:00', origem: 'OFFLINE' },
  { id: '3', resolvido: false, tipo_erro: 'SISTEMA', data_hora: '2026-12-01T10:00' },
  { id: '4', resolvido: false, tipo_erro: 'SISTEMA', data_hora: '2026-12-03T10:00' },
];

test('erros: por resolver e do sistema primeiro, depois o mais recente', () => {
  assert.deepEqual(ordenarErrosCampo(dados).map((e) => e.id), ['4', '3', '2', '1']);
});

test('erros: resumo', () => {
  assert.deepEqual(resumoDeErrosCampo(dados), { total: 4, porResolver: 3, sistemaPorResolver: 2, offline: 1 });
  assert.deepEqual(resumoDeErrosCampo([]), { total: 0, porResolver: 0, sistemaPorResolver: 0, offline: 0 });
});
