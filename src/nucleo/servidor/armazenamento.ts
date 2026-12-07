// Cria o armazenamento do sistema (SQLite) com o que ele precisa saber dos módulos registados.
import path from 'node:path';
import { RECURSOS, COLECOES, COLECOES_HISTORICO } from '../registro.ts';
import { StoreSqlite } from './store-sqlite.ts';

export const ARQUIVO_BASE = 'tradeflow.db';

function booleanos(colecao: string): ReadonlySet<string> {
  const def = RECURSOS[colecao];
  if (!def) return new Set<string>();
  return new Set(['arquivado', ...def.campos.filter((c) => c.tipo === 'booleano').map((c) => c.nome)]);
}

/** @param arquivo ':memory:' nos testes */
export function criarArmazenamento(config: { raiz: string; dadosDir: string }, arquivo = path.join(config.dadosDir, ARQUIVO_BASE)): StoreSqlite {
  return new StoreSqlite(arquivo, {
    esquemaDir: path.join(config.raiz, 'db', 'esquema'),
    semCache: new Set(COLECOES_HISTORICO),
    booleanos,
    json: { auditoria: ['alteracoes'], historico_registros: ['dados'] },
  }).abrir(COLECOES);
}
