import path from 'node:path';
import fs from 'node:fs';

// O Next.js empacota o servidor em .next/, por isso a raiz é a pasta de onde o comando correu.
const RAIZ = path.resolve(process.env.TF_RAIZ ?? process.cwd());

export interface Config {
  raiz: string;
  versao: string;
  dadosDir: string;
  cookieSeguro: boolean;
  adminEmail: string;
  /** Senha definida pelo dono na Vercel para o administrador que ainda nunca entrou (recuperação do 1.º acesso); vazio = não usar. */
  adminSenhaInicial: string;
  /** Token do Vercel Blob; vazio = ficheiros em disco local. */
  blobToken: string;
}

/** Lê um ficheiro .env simples (CHAVE=valor) sem dependências. */
function carregarEnv(): void {
  const arq = path.join(RAIZ, '.env');
  if (!fs.existsSync(arq)) return;
  for (const linha of fs.readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linha);
    if (m?.[1] && process.env[m[1]] === undefined) process.env[m[1]] = (m[2] ?? '').replace(/^["']|["']$/g, '');
  }
}

export function lerConfig(): Config {
  carregarEnv();
  const pacote: { version?: string } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  return {
    raiz: RAIZ,
    versao: String(pacote.version ?? '0.0.0'),
    // Na Vercel só /tmp aceita escrita (a cópia local da réplica Turso vive lá).
    dadosDir: path.resolve(RAIZ, process.env.TF_DADOS || (process.env.VERCEL ? '/tmp/tradeflow' : 'data')),
    // HTTPS na Vercel: cookie sempre Secure (só se desliga explicitamente fora da Vercel, para testes locais).
    cookieSeguro: process.env.TF_COOKIE_SEGURO === '1' || (Boolean(process.env.VERCEL) && process.env.TF_COOKIE_SEGURO !== '0'),
    blobToken: (process.env.BLOB_READ_WRITE_TOKEN ?? '').trim(),
    adminEmail: (process.env.TF_ADMIN_EMAIL || 'admin@tradeflow.local').trim().toLowerCase(),
    adminSenhaInicial: process.env.TF_ADMIN_SENHA_INICIAL ?? '',
  };
}
