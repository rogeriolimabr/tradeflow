// Migração única dos dados antigos (ficheiros data/*.json) para o SQLite.
// Corre sozinha no primeiro arranque com SQLite. Faz cópia de segurança antes e não apaga nada:
// os JSON antigos ficam em data/backups/json-antes-sqlite-<data>/.
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { RECURSOS, COLECOES } from '../registro.ts';
import type { StoreSqlite } from './store-sqlite.ts';

/** Ficheiro antigo: lista de objetos JSON (validado com Zod — dados de fora, D14). */
const EsquemaFicheiro = z.array(z.record(z.string(), z.json()));

export function migrarJsonSeNecessario(store: StoreSqlite, config: { dadosDir: string }): { copia: string; relatorio: Record<string, number> } | null {
  const dir = config.dadosDir;
  const existentes = COLECOES.filter((c) => fs.existsSync(path.join(dir, `${c}.json`)));
  if (!existentes.length) return null;
  const vazio = Object.keys(RECURSOS).every((c) => store.contar(c) === 0);
  if (!vazio) return null; // a base já tem dados: não mistura

  const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
  const copia = path.join(dir, 'backups', `json-antes-sqlite-${carimbo}`);
  fs.mkdirSync(copia, { recursive: true });
  for (const f of fs.readdirSync(dir)) {
    if (/\.json(\.bak)?$/.test(f)) fs.copyFileSync(path.join(dir, f), path.join(copia, f));
  }

  const ler = (c: string) => {
    try {
      const r = EsquemaFicheiro.safeParse(JSON.parse(fs.readFileSync(path.join(dir, `${c}.json`), 'utf8')));
      return r.success ? r.data : [];
    } catch {
      return [];
    }
  };
  const relatorio: Record<string, number> = {};
  store.transacao(() => {
    store.adiarChavesEstrangeiras(); // colaboradores <-> equipes referenciam-se mutuamente
    for (const c of COLECOES) {
      if (!existentes.includes(c)) continue;
      let n = 0;
      for (const r of ler(c)) {
        if (typeof r.id !== 'string' || !r.id) continue;
        if (c === 'sessoes' && typeof r.expira_em === 'number' && r.expira_em < Date.now()) continue;
        const recurso = typeof r.recurso === 'string' ? r.recurso : '';
        const registro = c === 'auditoria' ? { ...r, modulo: RECURSOS[recurso]?.modulo ?? 'nucleo' } : r;
        store.inserir(c, registro);
        n++;
      }
      relatorio[c] = n;
    }
  });
  for (const c of existentes) fs.renameSync(path.join(dir, `${c}.json`), path.join(copia, `${c}.migrado.json`));
  for (const f of fs.readdirSync(dir)) if (/\.json\.(bak|tmp)$/.test(f)) fs.rmSync(path.join(dir, f));
  return { copia, relatorio };
}
