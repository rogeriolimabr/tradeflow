import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Issue #478: `listar` só lê `por_pagina` (máx. 200); `limite` só vale em `opcoes`.
// Um ecrã de campo que peça `limite` recebia só 25 registos e os totais ficavam incompletos.
const pasta = new URL('../src/components/campo/', import.meta.url);

test('ecrãs de campo: recursos.listar usa por_pagina (≤ 200), nunca limite', () => {
  const erros: string[] = [];
  for (const f of readdirSync(pasta).filter((n) => /\.(tsx|ts|jsx|js)$/.test(n))) {
    const texto = readFileSync(new URL(f, pasta), 'utf8');
    for (const m of texto.matchAll(/recursos\.listar\(([^)]*)\)/g)) {
      const args = m[1] ?? '';
      if (/\blimite\s*:/.test(args)) erros.push(`${f}: usa limite em listar`);
      const p = /por_pagina\s*:\s*(\d+)/.exec(args);
      if (p && Number(p[1]) > 200) erros.push(`${f}: por_pagina ${p[1]} > 200`);
    }
  }
  assert.deepEqual(erros, []);
});
