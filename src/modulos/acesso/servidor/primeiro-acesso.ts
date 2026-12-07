import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { gerarHash, senhaTemporaria } from './senha.ts';
import { ehAdmin, PAPEL_ADMIN } from '../../../nucleo/papel.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import type { Config } from '../../../nucleo/servidor/config.ts';
import type { Registro } from '../../../nucleo/tipos.ts';

const ConfigPrimeiroAcesso = z.object({
  adminEmail: z.string().trim().min(1),
  dadosDir: z.string().min(1),
});

export type PrimeiroAcesso = { email: string; senha: string; arquivo: string };

/** Cria o primeiro administrador quando não há nenhum ativo. Devolve os dados de acesso ou null. */
export function garantirAdministrador(store: StoreSqlite, config: Config): PrimeiroAcesso | null {
  const { adminEmail, dadosDir } = ConfigPrimeiroAcesso.parse(config);
  if (store.todos('usuarios').some((u) => ehAdmin({ papel: String(u['papel'] ?? '') }) && !u.arquivado && u['ativo'])) return null;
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
