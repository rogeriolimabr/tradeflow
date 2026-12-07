// Verificador das DECISÕES PERMANENTES (docs/DECISOES-PERMANENTES.md). Corre em `npm run verificar`.
// Se falhar, corrija o código — não as decisões. Nenhuma IA pode alterar a impressão digital abaixo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const IMPRESSAO = '8998a8627349232d73fe892e60daccb462deadd072ae657de9eb10fa840e7594';
const erros = [];
const falhar = (arquivo, d, msg) => erros.push(`✗ [${d}] ${arquivo}: ${msg}`);
const ler = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const todos = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? todos(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// Impressão digital das decisões
const atual = fs.existsSync('docs/DECISOES-PERMANENTES.md') ? crypto.createHash('sha256').update(ler('docs/DECISOES-PERMANENTES.md')).digest('hex') : 'ausente';
if (atual !== IMPRESSAO) falhar('docs/DECISOES-PERMANENTES.md', 'D*', 'as decisões permanentes foram alteradas ou removidas');

// D6 — ecrãs exportáveis como ficheiros estáticos
for (const f of todos('src/app').filter((x) => !x.includes(`${path.sep}api${path.sep}`))) {
  if (/\.(js|ts|mjs)$/.test(f)) falhar(f, 'D6', 'fora de src/app/api as páginas são .tsx (o .ts fica reservado às rotas da API)');
  if (!/\.[jt]sx$/.test(f)) continue;
  const s = ler(f);
  if (/\.web\.[jt]sx$/.test(f)) continue; // só no site (ex.: redirecionar endereços antigos)
  if (/from ['"]next\/headers['"]/.test(s)) falhar(f, 'D6', 'página não pode ler cookies/cabeçalhos (use a API)');
  if (/export const dynamic\s*=\s*['"]force-dynamic/.test(s)) falhar(f, 'D6', 'página não pode ser gerada por pedido');
  if (/\[id\]/.test(f)) falhar(f, 'D6', 'registos abrem por parâmetro (?id=), não por pasta [id]');
}
const ENDERECOS_API = ['api', 'rotas'].map((n) => path.join('src', 'lib', n));
for (const f of todos('src').filter((x) => /\.[jt]sx?$/.test(x) && !ENDERECOS_API.includes(x.replace(/\.[jt]sx?$/, '')))) {
  const s = ler(f);
  if (/['"`]\/r\/\$\{[^}]+\}\/\$\{/.test(s)) falhar(f, 'D6', 'endereço de registo montado à mão: use src/lib/rotas.ts');
}

// D8 — dependências nativas só na pasta movel/
const raiz = JSON.parse(ler('package.json'));
for (const d of Object.keys({ ...raiz.dependencies, ...raiz.devDependencies })) if (d.startsWith('@capacitor')) falhar('package.json', 'D8', `${d} pertence a movel/package.json`);

// D14 — TypeScript estrito, sem any, unknown só justificado, Zod nas entradas, JavaScript só a descer
const JS_RESTANTES = 207; // só pode descer (cada migração atualiza para o novo número, nunca para cima)
const VERIFICADORES_BLOQUEADOS = [path.join('scripts', 'regras.js'), path.join('scripts', 'guardiao-regras.js')];
const pastasCodigo = ['src', 'scripts', 'tests'].flatMap((d) => (fs.existsSync(d) ? todos(d) : []));
const js = pastasCodigo.filter((f) => /\.(js|jsx|mjs)$/.test(f) && !VERIFICADORES_BLOQUEADOS.includes(f));
if (js.length > JS_RESTANTES) falhar('src', 'D14', `${js.length} ficheiros JavaScript (máximo ${JS_RESTANTES}): ficheiros novos só em .ts/.tsx`);
const SEM_TEXTO = (l) => l.replace(/\/\/.*$/, '').replace(/'[^']*'|"[^"]*"|`[^`]*`/g, "''");
for (const f of pastasCodigo.filter((x) => /\.(ts|tsx|mts)$/.test(x) && !x.endsWith('.d.ts'))) {
  const linhas = ler(f).split('\n');
  linhas.forEach((l, i) => {
    const c = SEM_TEXTO(l);
    if (/(:|\bas|<|\|)\s*any\b|\bany\[\]|,\s*any\s*>/.test(c)) falhar(`${f}:${i + 1}`, 'D14', 'proibido any');
    if (/\bunknown\b/.test(c) && !/tipo-unknown:/.test(`${linhas[i - 1] ?? ''} ${l}`)) falhar(`${f}:${i + 1}`, 'D14', 'unknown sem o comentário "tipo-unknown: <motivo>"');
    if (/@ts-(ignore|nocheck|expect-error)/.test(l)) falhar(`${f}:${i + 1}`, 'D14', 'proibido silenciar o TypeScript');
  });
}
for (const f of todos(path.join('src', 'app', 'api')).filter((x) => /route\.ts$/.test(x))) {
  if (/ctx\.corpo\(\)/.test(ler(f))) falhar(f, 'D14', 'rota .ts lê o corpo sem Zod: use corpoValidado(ctx, esquema)');
}
if (!fs.existsSync('tsconfig.json') || !/"strict":\s*true/.test(ler('tsconfig.json'))) falhar('tsconfig.json', 'D14', 'TypeScript tem de estar em modo strict');

// D15 — reutilizar antes de construir: cada módulo e cada ferramenta nova tem entrada no diário de pesquisa
const diario = fs.existsSync(path.join('docs', 'REUTILIZACAO.md')) ? ler(path.join('docs', 'REUTILIZACAO.md')) : '';
if (!diario) falhar('docs/REUTILIZACAO.md', 'D15', 'diário de pesquisa em falta');
for (const m of fs.readdirSync(path.join('src', 'modulos'), { withFileTypes: true }).filter((e) => e.isDirectory())) {
  if (!new RegExp(`\\b${m.name}\\b`).test(diario)) falhar(path.join('src', 'modulos', m.name), 'D15', 'módulo sem entrada em docs/REUTILIZACAO.md (pesquisar no GitHub antes de construir)');
}
const FERRAMENTAS_ANTERIORES = ['regras', 'guardiao-regras', 'importar-amostra', 'importar-base44', 'redefinir-admin', 'decisoes', 'auditoria-seguranca', 'build-app'];
for (const f of fs.readdirSync('scripts').filter((x) => /\.(m?[jt]s)$/.test(x))) {
  const nome = f.replace(/\.(m?[jt]s)$/, '');
  if (!FERRAMENTAS_ANTERIORES.includes(nome) && !diario.includes(nome)) falhar(path.join('scripts', f), 'D15', 'ferramenta sem entrada em docs/REUTILIZACAO.md');
}

if (erros.length) { console.error(erros.join('\n')); console.error('\nDecisões permanentes em docs/DECISOES-PERMANENTES.md. Corrija o código.'); process.exit(1); }
console.log('✓ Decisões permanentes respeitadas.');
