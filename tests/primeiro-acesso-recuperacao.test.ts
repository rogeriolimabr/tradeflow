// Recuperação do 1.º acesso pela variável TF_ADMIN_SENHA_INICIAL (definida pelo dono na Vercel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { garantirAdministrador, recuperarPrimeiroAcesso } from '../src/modulos/acesso/servidor/primeiro-acesso.ts';
import { conferirSenha } from '../src/modulos/acesso/servidor/senha.ts';

const base = { raiz: process.cwd(), versao: '0', dadosDir: '/tmp', cookieSeguro: false, blobToken: '', adminEmail: 'admin@tradeflow.local', adminSenhaInicial: '' };

function preparar() {
  const store = criarArmazenamento(base, ':memory:');
  const primeiro = garantirAdministrador(store, base);
  assert.ok(primeiro);
  const admin = () => store.todos('usuarios').find((u) => u['email'] === base.adminEmail);
  return { store, admin };
}

test('admin que nunca entrou recebe a senha definida pelo dono, com troca obrigatória', () => {
  const { store, admin } = preparar();
  const senha = 'Dono-Define-2026!';
  garantirAdministrador(store, { ...base, adminSenhaInicial: senha });
  assert.ok(conferirSenha(senha, admin()?.['senha_hash']));
  assert.equal(admin()?.['deve_trocar_senha'], true);
  assert.equal(recuperarPrimeiroAcesso(store, base.adminEmail, senha), false); // já aplicada: não volta a escrever
});

test('depois do primeiro login a variável deixa de ter efeito', () => {
  const { store, admin } = preparar();
  const atual = admin();
  assert.ok(atual);
  store.substituir('usuarios', { ...atual, ultimo_acesso: new Date().toISOString() });
  assert.equal(recuperarPrimeiroAcesso(store, base.adminEmail, 'Outra-Senha-Longa-1'), false);
  assert.ok(!conferirSenha('Outra-Senha-Longa-1', admin()?.['senha_hash']));
});

test('senha curta ou vazia é ignorada', () => {
  const { store } = preparar();
  assert.equal(recuperarPrimeiroAcesso(store, base.adminEmail, ''), false);
  assert.equal(recuperarPrimeiroAcesso(store, base.adminEmail, 'curta'), false);
});
