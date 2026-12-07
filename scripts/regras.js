// Verificação automática das regras do AGENTS.md e de docs/REGRAS-PERMANENTES.md.
// Uso: npm run regras   (falha com código 1 se alguma regra for quebrada)

import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const falhas = [];
const falhar = (arq, regra, detalhe) => falhas.push(`✗ [${regra}] ${path.relative(RAIZ, arq)}${detalhe ? ` — ${detalhe}` : ''}`);
const P = (...x) => path.join(RAIZ, ...x);
/** Caminho sem extensão: as regras valem igual para .js/.jsx/.ts/.tsx. */
const semExt = (p) => String(p).replace(/\.(m?[jt]sx?)$/, '');
const eh = (arq, ...alvo) => semExt(arq) === semExt(P(...alvo));

// R7/M4: o registo de módulos tem de montar sem erros (valida campos, refs, tipos, inquilino).
let RECURSOS = {};
try {
  // (JS ou TypeScript: o registo pode ter qualquer das extensões — autorização de 07/12/2026, docs/AUTORIZACOES.md)
  const registo = ['registro.ts', 'registro.js'].map((f) => path.join(RAIZ, 'src', 'nucleo', f)).find((f) => fs.existsSync(f));
  ({ RECURSOS } = await import(new URL(`file://${registo}`).href));
} catch (e) {
  falhas.push(`✗ [M4] registo de módulos inválido — ${e.message}`);
}

function listar(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name.startsWith('.') ? [] : listar(p);
    return /\.(js|jsx|mjs|ts|tsx|mts)$/.test(e.name) && !e.name.endsWith('.d.ts') ? [p] : [];
  });
}
const ler = (p) => fs.readFileSync(p, 'utf8');
const em = (p, ...pastas) => pastas.some((x) => p.startsWith(P(x) + path.sep) || p === P(x));
const ehServidor = (p) => p.split(path.sep).includes('servidor') || semExt(p).endsWith(path.join('modulos', 'servidor'));
const imports = (txt) => [...txt.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1] ?? m[2]);

const nomes = Object.keys(RECURSOS);
const literalRecurso = nomes.length ? new RegExp(`['"\`](${nomes.join('|')})['"\`]`) : null;
const semComentarios = (l) => !/^\s*(\/\/|\*|\/\*)/.test(l);
const arquivos = [...listar(P('src')), ...listar(P('scripts'))].filter((p) => !eh(p, 'scripts', 'regras.js') && !eh(p, 'scripts', 'guardiao-regras.js'));

for (const arq of arquivos) {
  const txt = ler(arq);
  const linhas = txt.split('\n');
  const deps = imports(txt);
  const cliente = em(arq, 'src/components', 'src/hooks', 'src/lib') || (em(arq, 'src/app') && !em(arq, 'src/app/api'));
  const partilhado = (em(arq, 'src/nucleo') || em(arq, 'src/modulos')) && !ehServidor(arq);

  // R2: interface nunca importa código de servidor.
  if (cliente && deps.some((d) => /(^|\/)servidor(\/|$)|modulos\/servidor|^node:/.test(d))) falhar(arq, 'R2', 'interface importa código de servidor');
  // M3: código partilhado (núcleo e módulos fora de servidor/) corre no navegador: sem node:, sem servidor/.
  if (partilhado && deps.some((d) => /^node:|(^|\/)servidor(\/|$)/.test(d))) falhar(arq, 'M3', 'código partilhado importa servidor ou node:');
  // R3: só src/lib/api.js faz fetch.
  if (cliente && /\bfetch\(/.test(txt) && !eh(arq, 'src/lib/api.js')) falhar(arq, 'R3', 'use src/lib/api.js em vez de fetch');
  // R1 + M1: componentes genéricos e o núcleo não citam cadastros pelo nome.
  if (literalRecurso && (em(arq, 'src/components/comum', 'src/components/recurso') || em(arq, 'src/nucleo'))) {
    linhas.forEach((l, i) => { if (semComentarios(l) && literalRecurso.test(l)) falhar(arq, em(arq, 'src/nucleo') ? 'M1' : 'R1', `linha ${i + 1}: nome de cadastro fixo`); });
  }
  // M1: o núcleo só conhece os módulos pelos dois pontos de registo.
  if (em(arq, 'src/nucleo')) {
    const permitido = { [semExt(P('src/nucleo/registro.js'))]: '../modulos/index', [semExt(P('src/nucleo/servidor/contexto.js'))]: '../../modulos/servidor' }[semExt(arq)];
    for (const d of deps) if (/modulos\//.test(d) && semExt(d) !== permitido) falhar(arq, 'M1', `o núcleo não pode importar ${d}`);
  }
  // M2: um módulo só usa a API pública de outro (opcoes.js, regras.js, papeis.js).
  // (src/modulos/index.js e servidor.js são os registos: podem ligar qualquer módulo.)
  if (em(arq, 'src/modulos') && path.dirname(arq) !== P('src/modulos')) {
    const meu = path.relative(P('src/modulos'), arq).split(path.sep)[0];
    for (const d of deps.filter((x) => x.startsWith('.'))) {
      const alvo = path.relative(P('src/modulos'), path.resolve(path.dirname(arq), d));
      const [outro, ...resto] = alvo.split(path.sep);
      if (alvo.startsWith('..') || outro === meu || !resto.length) continue;
      if (!['opcoes', 'regras', 'papeis'].includes(semExt(resto.join('/')))) falhar(arq, 'M2', `usa interno do módulo "${outro}" (${d}); use opcoes.js/regras.js/papeis.js`);
    }
  }
  // R4: gravação direta no store só no servidor (núcleo/módulos) e em scripts.
  if (!(em(arq, 'scripts') || ehServidor(arq)) && /store\.(inserir|substituir|remover)\(/.test(txt)) falhar(arq, 'R4', 'grave via registros.*');
  // R6: papéis só via ehAdmin()/pode(), exceto onde os papéis são definidos.
  const definePapeis = eh(arq, 'src/nucleo/papel.js') || eh(arq, 'src/modulos/acesso/papeis.js');
  if (!definePapeis && /papel\s*[!=]==?\s*['"A-Z]/.test(txt)) falhar(arq, 'R6', 'use ehAdmin()/pode() em vez de comparar papel');
  // R13 / R15 / R17
  if (deps.includes('next/font/google')) falhar(arq, 'R13', 'next/font/google precisa de internet');
  if (/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(txt) && !eh(arq, 'src/app/layout.jsx')) falhar(arq, 'R15', 'HTML cru');
  if (em(arq, 'src/components') && !em(arq, 'src/components/ui') && linhas.length > 220) falhar(arq, 'R17', `${linhas.length} linhas (máx. 220)`);
}

// M4: cada módulo declara-se com definirModulo e cada recurso com definirRecurso.
for (const mod of fs.existsSync(P('src/modulos')) ? fs.readdirSync(P('src/modulos'), { withFileTypes: true }).filter((e) => e.isDirectory()) : []) {
  const idx = ['index.ts', 'index.js'].map((f) => P('src/modulos', mod.name, f)).find((f) => fs.existsSync(f)) ?? P('src/modulos', mod.name, 'index.js');
  if (!fs.existsSync(idx) || !/definirModulo\(/.test(ler(idx))) falhar(idx, 'M4', 'módulo sem index.js com definirModulo()');
  for (const r of listar(P('src/modulos', mod.name, 'recursos'))) if (!/definirRecurso\(/.test(ler(r))) falhar(r, 'M4', 'recurso sem definirRecurso()');
}

// R5: rotas de API.
for (const arq of listar(P('src/app/api')).filter((p) => /route\.[jt]s$/.test(p))) {
  const txt = ler(arq);
  if (!/\brota\(/.test(txt)) falhar(arq, 'R5', 'rota sem rota()');
  if (!/runtime = 'nodejs'/.test(txt)) falhar(arq, 'R5', "falta export const runtime = 'nodejs'");
  if (!/dynamic = 'force-dynamic'/.test(txt)) falhar(arq, 'R5', "falta export const dynamic = 'force-dynamic'");
  const permitida = ['auth/entrar', 'auth/sair', 'saude'].some((x) => arq.includes(path.join('api', ...x.split('/'))));
  if (/publica: true/.test(txt) && !permitida) falhar(arq, 'R5', 'rota pública não autorizada');
}

// R11/R12 + guardião das regras permanentes no fluxo de verificação.
const pacote = JSON.parse(ler(P('package.json')));
const PERMITIDAS = ['@next/swc-wasm-nodejs', 'next', 'react', 'react-dom', 'tailwindcss', '@tailwindcss/postcss', 'postcss', 'radix-ui',
  'class-variance-authority', 'clsx', 'tailwind-merge', 'lucide-react', 'sonner', 'tw-animate-css',
  // Acrescentadas com autorização do dono em 07/12/2026 (docs/AUTORIZACOES.md) — só JavaScript puro:
  'typescript', 'zod', '@types/react', '@types/react-dom', '@types/node', 'react-hook-form', '@hookform/resolvers', '@tanstack/react-query', 'idb',
  '@vercel/blob', '@tursodatabase/serverless', 'resend', 'web-push', '@types/web-push', 'papaparse', '@types/papaparse'];
for (const dep of Object.keys({ ...pacote.dependencies, ...pacote.devDependencies })) if (!PERMITIDAS.includes(dep)) falhar(P('package.json'), 'R11', `dependência não autorizada: ${dep}`);
for (const s of ['dev', 'build']) if (!String(pacote.scripts?.[s]).includes('--webpack')) falhar(P('package.json'), 'R12', `script "${s}" sem --webpack`);
if (pacote.dependencies?.next !== pacote.dependencies?.['@next/swc-wasm-nodejs']) falhar(P('package.json'), 'R12', 'next e @next/swc-wasm-nodejs têm de ter a mesma versão');
if (!String(pacote.scripts?.verificar).startsWith('node scripts/guardiao-regras.js')) falhar(P('package.json'), 'R0', 'o "verificar" tem de começar pelo guardião das regras permanentes');
if (!fs.existsSync(P('scripts/guardiao-regras.js'))) falhar(P('scripts/guardiao-regras.js'), 'R0', 'guardião das regras permanentes em falta');

if (falhas.length) {
  console.error(`\nRegras quebradas (${falhas.length}):\n${falhas.join('\n')}\n`);
  process.exit(1);
}
console.log('✓ Regras do AGENTS.md: tudo certo.');
