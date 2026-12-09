// TRBACe: nenhuma rota do servidor pode ficar sem decisão de permissão.
// Cada route.* tem de (a) usar a rota() do núcleo (sessão obrigatória), (b) verificar pode()/ehAdmin() ou delegar
// num serviço (ctx.servicos.*, que decide pela matriz da empresa), ou (c) estar na lista de rotas abertas abaixo,
// com o motivo. Rota nova fora disto faz o teste falhar. Nunca se compara nome de papel (ver tests/funcoes-pode.test.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', 'src', 'app');

function rotas(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...rotas(p));
    else if (/^route\.(js|ts)$/.test(nome)) out.push(p);
  }
  return out;
}

/** Rotas sem permissão de recurso, com o motivo (só da própria sessão ou públicas). */
const ABERTAS: Record<string, string> = {
  'api/auth/entrar/route.ts': 'login: ainda não há sessão',
  'api/auth/sair/route.js': 'termina a própria sessão',
  'api/auth/eu/route.js': 'devolve só o utilizador da própria sessão',
  'api/auth/senha/route.js': 'muda só a própria senha',
  'api/saude/route.js': 'sonda de saúde sem dados',
};

const todas = rotas(RAIZ).map((p) => ({ rel: relative(RAIZ, p).split('\\').join('/'), src: readFileSync(p, 'utf8') }));

test('há rotas para verificar e a lista de abertas não tem entradas mortas', () => {
  assert.ok(todas.length >= 15);
  for (const k of Object.keys(ABERTAS)) assert.ok(todas.some((r) => r.rel === k), `rota aberta inexistente: ${k}`);
});

test('toda a rota decide permissão (pode, ehAdmin ou serviço) ou está justificada como aberta', () => {
  const sem = todas.filter((r) => !ABERTAS[r.rel] && !/\bpode\(|\behAdmin\(|ctx\.servicos\./.test(r.src));
  assert.deepEqual(sem.map((r) => r.rel), [], 'rota sem verificação de permissão');
});

test('rotas não abertas passam pela rota() do núcleo (sessão obrigatória)', () => {
  const sem = todas.filter((r) => !ABERTAS[r.rel] && !/from '@\/nucleo\/servidor\/rota'/.test(r.src));
  assert.deepEqual(sem.map((r) => r.rel), []);
});

test('nenhuma rota compara o nome do papel', () => {
  const mau = todas.filter((r) => /\.papel\s*[!=]==?\s*['"]/.test(r.src));
  assert.deepEqual(mau.map((r) => r.rel), []);
});
