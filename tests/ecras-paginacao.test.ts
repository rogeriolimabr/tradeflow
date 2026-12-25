import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Issue #478 (parte fora do campo): `listar` só lê `por_pagina` (máx. 200); `limite` só vale em `opcoes`.
const raiz = new URL('../src/components/', import.meta.url).pathname;

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(tsx|ts|jsx|js)$/.test(n) ? [p] : [];
  });
}

test('ecrãs: recursos.listar usa por_pagina (≤ 200), nunca limite', () => {
  const erros: string[] = [];
  for (const f of ficheiros(raiz)) {
    const texto = readFileSync(f, 'utf8');
    for (const m of texto.matchAll(/recursos\.listar\(([^;]*?)\)\s*[,:)]/g)) {
      const args = m[1] ?? '';
      if (/\blimite\s*:/.test(args)) erros.push(`${f}: usa limite em listar`);
      const p = /por_pagina\s*:\s*(\d+)/.exec(args);
      if (p && Number(p[1]) > 200) erros.push(`${f}: por_pagina ${p[1]} > 200`);
    }
  }
  assert.deepEqual(erros, []);
});
