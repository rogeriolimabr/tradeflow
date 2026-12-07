import fs from 'node:fs';
import path from 'node:path';
import { gerarHash, senhaTemporaria } from './senha.js';
import { ehAdmin, PAPEL_ADMIN } from '../../../nucleo/papel.ts';

/** Cria o primeiro administrador quando não há nenhum ativo. Devolve os dados de acesso ou null. */
export function garantirAdministrador(store, config) {
  if (store.todos('usuarios').some((u) => ehAdmin(u) && !u.arquivado && u.ativo)) return null;
  const senha = senhaTemporaria(12);
  const agora = new Date().toISOString();
  const existente = store.todos('usuarios').find((u) => u.email === config.adminEmail);
  const admin = {
    ...(existente ?? { criado_em: agora, criado_por: null, versao: 0 }),
    nome: existente?.nome ?? 'Administrador',
    email: config.adminEmail,
    papel: PAPEL_ADMIN,
    empresa_id: null,
    colaborador_id: null,
    ativo: true,
    arquivado: false,
    senha_hash: gerarHash(senha),
    deve_trocar_senha: true,
    ultimo_acesso: existente?.ultimo_acesso ?? null,
    versao: (existente?.versao ?? 0) + 1,
    atualizado_em: agora,
    atualizado_por: null,
  };
  if (existente) store.substituir('usuarios', admin);
  else store.inserir('usuarios', admin);
  store.gravarTudo();
  const arquivo = path.join(config.dadosDir, 'PRIMEIRO-ACESSO.txt');
  fs.writeFileSync(arquivo, `TradeFlow — primeiro acesso\nE-mail: ${config.adminEmail}\nSenha temporária: ${senha}\nApague este ficheiro depois de entrar e trocar a senha.\n`, { mode: 0o600 });
  return { email: config.adminEmail, senha, arquivo };
}
