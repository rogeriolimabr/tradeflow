// T6: datas e horas no fuso da operação, não no do aparelho.
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatarDataHora, definirFusoOperacao, fusoDaOperacao, FUSO_PADRAO } from '../src/nucleo/texto.ts';

test('por omissão mostra a hora de Luanda (UTC+1), seja qual for o fuso do aparelho', () => {
  assert.equal(fusoDaOperacao(), FUSO_PADRAO);
  assert.equal(formatarDataHora('2026-12-07T22:30:00Z'), '07/12/2026 23:30');
  assert.equal(formatarDataHora('2026-12-07T23:30:00Z'), '08/12/2026 00:30', 'passa para o dia seguinte');
});

test('o fuso é configurável por chamada e para a operação', () => {
  assert.equal(formatarDataHora('2026-12-07T22:30:00Z', 'America/Sao_Paulo'), '07/12/2026 19:30');
  try {
    definirFusoOperacao('Europe/Lisbon');
    assert.equal(formatarDataHora('2026-07-07T12:00:00Z'), '07/07/2026 13:00', 'Lisboa com horário de verão');
  } finally { definirFusoOperacao(FUSO_PADRAO); }
});

test('fuso inválido é recusado; valores vazios ou inválidos dão texto vazio', () => {
  assert.throws(() => definirFusoOperacao('Marte/Olympus'), /inválido/);
  assert.equal(formatarDataHora(''), '');
  assert.equal(formatarDataHora('lixo'), '');
  assert.equal(formatarDataHora(true), '');
});

test('o resultado não depende do fuso do processo (TZ)', () => {
  const antes = process.env['TZ'];
  try {
    process.env['TZ'] = 'Pacific/Auckland';
    assert.equal(formatarDataHora('2026-12-07T22:30:00Z'), '07/12/2026 23:30');
  } finally { if (antes === undefined) delete process.env['TZ']; else process.env['TZ'] = antes; }
});
