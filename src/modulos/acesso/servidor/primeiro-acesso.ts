import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { conferirSenha, gerarHash, senhaTemporaria } from './senha.ts';
import { ehAdmin, PAPEL_ADMIN } from '../../../nucleo/papel.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import type { Config } from '../../../nucleo/servidor/config.ts';
import type { Registro } from '../../../nucleo/tipos.ts';

const ConfigPrimeiroAcesso = z.object({
  adminEmail: z.string().trim().min(1),
  dadosDir: z.string().min(1),
  adminSenhaInicial: z.string().default(''),
});

/** Mínimo para a senha que o dono define na Vercel (TF_ADMIN_SENHA_INICIAL). */
const MIN_SENHA_INICIAL = 12;

export type PrimeiroAcesso = { email: string; senha: string; arquivo: string };

/** Cria o primeiro administrador quando não há nenhum ativo. Devolve os dados de acesso ou null. */
export function garantirAdministrador(store: StoreSqlite, config: Config): PrimeiroAcesso | null {
  const { adminEmail, dadosDir, adminSenhaInicial } = ConfigPrimeiroAcesso.parse(config);
  if (store.todos('usuarios').some((u) => ehAdmin({ papel: String(u['papel'] ?? '') }) && !u.arquivado && u['ativo'])) {
    recuperarPrimeiroAcesso(store, adminEmail, adminSenhaInicial);
    return null;
  }
  const senha = senhaTemporaria(12);
  const agora = new Date().toISOString();
  const existente = store.todos('usuarios').find((u) => u['email'] === adminEmail);
  const admin: Registro = {
    ...(existente ?? { id: '', criado_em: agora, criado_por: null, versao: 0 }),
    nome: existente?.['nome'] ?? 'Administrador',
    email: adminEmail,
    papel: PAPEL_ADMIN,
    empresa_id: null,
    colaborador_id: null,
    ativo: true,
    arquivado: false,
    senha_hash: gerarHash(senha),
    deve_trocar_senha: true,
    ultimo_acesso: existente?.['ultimo_acesso'] ?? null,
    versao: (existente?.versao ?? 0) + 1,
    atualizado_em: agora,
    atualizado_por: null,
  };
  if (existente) store.substituir('usuarios', admin);
  else store.inserir('usuarios', admin);
  store.gravarTudo();
  const arquivo = path.join(dadosDir, 'PRIMEIRO-ACESSO.txt');
  fs.writeFileSync(arquivo, `TradeFlow — primeiro acesso\nE-mail: ${adminEmail}\nSenha temporária: ${senha}\nApague este ficheiro depois de entrar e trocar a senha.\n`, { mode: 0o600 });
  return { email: adminEmail, senha, arquivo };
}

/**
 * Recuperação do 1.º acesso sem passar a senha por ninguém: se o dono definir TF_ADMIN_SENHA_INICIAL na Vercel e o
 * administrador desse e-mail ainda NUNCA entrou, a senha dele passa a ser essa (com troca obrigatória no 1.º login).
 * Depois do primeiro login a variável deixa de ter efeito (não é uma porta permanente). A senha nunca vai para os registos.
 */
export function recuperarPrimeiroAcesso(store: StoreSqlite, adminEmail: string, senha: string): boolean {
  if (senha.length < MIN_SENHA_INICIAL) return false;
  const admin = store.todos('usuarios').find((u) => u['email'] === adminEmail && ehAdmin({ papel: String(u['papel'] ?? '') }));
  if (!admin || admin.arquivado || !admin['ativo'] || admin['ultimo_acesso']) return false;
  if (conferirSenha(senha, admin['senha_hash'])) return false; // já aplicada num arranque anterior
  const agora = new Date().toISOString();
  store.substituir('usuarios', {
    ...admin,
    senha_hash: gerarHash(senha),
    deve_trocar_senha: true,
    versao: (admin.versao ?? 0) + 1,
    atualizado_em: agora,
    atualizado_por: null,
  });
  store.gravarTudo();
  console.log(`[primeiro acesso] senha do administrador ${adminEmail} definida pela variável TF_ADMIN_SENHA_INICIAL (troca obrigatória no 1.º login)`);
  return true;
}
