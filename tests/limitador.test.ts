// T2: o limitador de login guarda as falhas na base (partilhadas entre instâncias).
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { criarLimitador } from '../src/modulos/acesso/servidor/sessoes.ts';

const cfg = { raiz: process.cwd(), dadosDir: '' };

test('bloqueia ao atingir o máximo e liberta com sucesso', () => {
  const store = criarArmazenamento(cfg, ':memory:');
  const l = criarLimitador(store, { maximo: 3 });
  for (let i = 0; i < 2; i++) l.falhou('a@x|1.1.1.1');
  assert.equal(l.bloqueado('a@x|1.1.1.1'), false);
  l.falhou('a@x|1.1.1.1');
  assert.equal(l.bloqueado('a@x|1.1.1.1'), true);
  assert.equal(l.bloqueado('b@x|1.1.1.1'), false, 'outra chave não é afetada');
  l.sucesso('a@x|1.1.1.1');
  assert.equal(l.bloqueado('a@x|1.1.1.1'), false);
});

test('duas instâncias sobre a mesma base partilham a contagem', () => {
  const store = criarArmazenamento(cfg, ':memory:');
  const l1 = criarLimitador(store, { maximo: 2 });
  const l2 = criarLimitador(store, { maximo: 2 });
  l1.falhou('k');
  l2.falhou('k');
  assert.equal(l1.bloqueado('k'), true);
  assert.equal(l2.bloqueado('k'), true);
});

test('a contagem guardada não contém o e-mail nem o IP em claro', () => {
  const store = criarArmazenamento(cfg, ':memory:');
  criarLimitador(store).falhou('pessoa@exemplo.ao|10.0.0.1');
  const linhas = store.todos('limite_login');
  assert.equal(linhas.length, 1);
  assert.ok(!JSON.stringify(linhas).includes('pessoa'));
});

test('a janela expira e limparExpirados apaga as antigas', () => {
  const store = criarArmazenamento(cfg, ':memory:');
  const l = criarLimitador(store, { maximo: 1, janelaMs: 1000 });
  l.falhou('k');
  assert.equal(l.bloqueado('k'), true);
  const real = Date.now;
  Date.now = () => real() + 2000;
  try {
    assert.equal(l.limparExpirados(), 1);
    assert.equal(l.bloqueado('k'), false);
    assert.equal(store.todos('limite_login').length, 0);
  } finally { Date.now = real; }
});
