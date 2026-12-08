// AUDITORIA DE SEGURANÇA (decisões D12/D13). Sem dependências.
//   npm run auditoria            → completa: OWASP Top 10, segredos, dependências (npm audit), regras, testes
//   npm run auditoria -- --rapida → só verificações estáticas (corre dentro de `npm run verificar`)
// Grava o relatório em docs/auditorias/AAAA-MM-DD.md (data de Luanda). Falha CRÍTICA ou ALTA → código de saída 1.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const RAPIDA = process.argv.includes('--rapida');
const resultados = [];
const registar = (owasp, severidade, titulo, ok, detalhe = '') => resultados.push({ owasp, severidade, titulo, ok, detalhe });
const ler = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '');
/** Lê um módulo pelo caminho sem extensão (JS ou TypeScript — migração gradual, D14). */
const lerMod = (base) => ler(['.ts', '.tsx', '.js', '.jsx', '.mjs'].map((e) => base + e).find((f) => fs.existsSync(f)) ?? '');
const semExt = (f) => f.replace(/\.(m?[jt]sx?)$/, '');
const IGNORAR = new Set(['node_modules', '.next', 'out', 'data', '.git', 'android', 'test-results']);
const ficheiros = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (IGNORAR.has(e.name)) return [];
  const p = path.join(dir, e.name);
  return e.isDirectory() ? ficheiros(p) : [p];
}) : []);
const codigo = ficheiros('src').filter((f) => /\.(js|jsx|mjs|ts|tsx|mts)$/.test(f) && !f.endsWith('.d.ts'));
const servidor = codigo.filter((f) => f.includes(`${path.sep}servidor${path.sep}`) || f.includes(`${path.sep}api${path.sep}`) || /proxy\.[jt]s$/.test(f));
const procurar = (lista, regex, { aceitarMarcador } = {}) => lista.flatMap((f) => {
  const linhas = ler(f).split('\n');
  // Com marcador "sql-seguro: <motivo>" na linha ou na anterior, a interpolação foi revista (identificadores validados).
  return linhas.map((l, i) => (regex.test(l) && !(aceitarMarcador && /sql-seguro:/.test(`${linhas[i - 1] ?? ''} ${l}`)) ? `${f}:${i + 1}` : null)).filter(Boolean); // nosemgrep: regex_dos — regex fixa sobre texto do próprio repositório, sem retrocesso
});
// Sem shell. O npm corre pelo node (npm_execpath, definido por `npm run`), que também serve no Windows.
const npmCli = process.env.npm_execpath;
const correr = (cmd, args) => (cmd === 'npm' && npmCli ? spawnSync(process.execPath, [npmCli, ...args], { encoding: 'utf8', shell: false }) : spawnSync(cmd, args, { encoding: 'utf8', shell: false }));

// ---------------------------------------------------------------- Regras e decisões permanentes
for (const [titulo, script] of [['Regras permanentes intactas (SHA-256)', 'scripts/guardiao-regras.js'], ['Regras do AGENTS.md', 'scripts/regras.js'], ['Decisões permanentes', 'scripts/decisoes.js']]) {
  const r = correr(process.execPath, [script]);
  registar('REGRAS', 'CRITICO', titulo, r.status === 0, r.status === 0 ? '' : (r.stderr || r.stdout).trim().slice(0, 600));
}

// ---------------------------------------------------------------- A01 Controlo de acesso
const rotas = ficheiros('src/app/api').filter((f) => /route\.[jt]s$/.test(f));
const semRota = rotas.filter((f) => /export\s+(const|async function|function)\s+(GET|POST|PATCH|PUT|DELETE)\b/.test(ler(f)) && !/export const (GET|POST|PATCH|PUT|DELETE) = rota\(/.test(ler(f)));
registar('A01', 'CRITICO', 'Todas as rotas da API passam por rota() (sessão, CSRF, erros)', !semRota.length, semRota.join(', '));
const PUBLICAS = ['auth/entrar/route', 'auth/sair/route', 'saude/route'].map((x) => path.join('src', 'app', 'api', ...x.split('/')));
const publicas = rotas.filter((f) => /publica:\s*true/.test(ler(f)));
const publicasExtra = publicas.filter((f) => !PUBLICAS.includes(semExt(f)));
registar('A01', 'CRITICO', 'Só as rotas públicas autorizadas (entrar, sair, saúde) dispensam sessão', !publicasExtra.length, publicasExtra.join(', '));
registar('A01', 'ALTO', 'Ficheiros servidos só à própria empresa', /empresa/.test(lerMod('src/nucleo/servidor/arquivos')) && /ler\(ctx\.usuario/.test(lerMod(path.join('src', 'app', 'api', 'arquivos', '[empresa]', '[nome]', 'route'))));
registar('A01', 'ALTO', 'CORS só para as origens da app nativa', /origemDaApp\(origem\)/.test(lerMod('src/proxy')) && !/Allow-Origin['"]?:\s*['"]\*/.test(lerMod('src/proxy')));

// ---------------------------------------------------------------- A02 Falhas criptográficas
registar('A02', 'CRITICO', 'Senhas com scrypt e comparação em tempo constante', /scryptSync/.test(lerMod('src/modulos/acesso/servidor/senha')) && /timingSafeEqual/.test(lerMod('src/modulos/acesso/servidor/senha')));
const hashesFracos = procurar(codigo, /createHash\(['"](md5|sha1)['"]\)/);
registar('A02', 'ALTO', 'Sem MD5/SHA-1 no código', !hashesFracos.length, hashesFracos.join(', '));
registar('A02', 'ALTO', 'Tokens de sessão aleatórios (32 bytes) e guardados só como hash', /randomBytes\(32\)/.test(lerMod('src/modulos/acesso/servidor/sessoes')) && /hashToken/.test(lerMod('src/modulos/acesso/servidor/sessoes')));
const aut = lerMod('src/modulos/acesso/servidor/autenticacao');
registar('A02', 'ALTO', 'Cookie de sessão HttpOnly + SameSite=Strict (+ Secure em produção)', /HttpOnly/.test(aut) && /SameSite=Strict/.test(aut) && /Secure/.test(aut) && /VERCEL/.test(lerMod('src/nucleo/servidor/config')));
const cfg = ler('next.config.mjs');
registar('A02', 'ALTO', 'HSTS (HTTPS obrigatório) no site', /Strict-Transport-Security/.test(cfg));
registar('A02', 'ALTO', 'App nativa só fala com a API por HTTPS', /https:\\\/\\\//.test(lerMod('scripts/build-app')));

// ---------------------------------------------------------------- A03 Injeção
const perigosos = procurar(codigo, /\beval\(|new Function\(|child_process|execSync\(/);
registar('A03', 'CRITICO', 'Sem eval / new Function / execução de comandos no código da aplicação', !perigosos.length, perigosos.join(', '));
const HTML_CRU = new RegExp(['dangerously', 'SetInnerHTML'].join(''));
const html = procurar(codigo, HTML_CRU).filter((x) => !/^src.app.layout\.[jt]sx:/.test(x));
registar('A03', 'ALTO', 'HTML injetado só no script fixo do tema', !html.length, html.join(', '));
const sqlConcatenado = procurar(servidor.concat(ficheiros('src/nucleo/servidor')), /prepare\(`[^`]*\$\{(?![^}]*ident\()/, { aceitarMarcador: true });
registar('A03', 'CRITICO', 'SQL sempre com parâmetros (sem valores colados no texto)', !sqlConcatenado.length, sqlConcatenado.join(', '));
const sqlPorConfirmar = procurar(servidor.concat(ficheiros('src/nucleo/servidor')), /\.(exec|prepare)\([^`'"]*\+/);
registar('A03', 'ALTO', 'SQL sem concatenação de texto', !sqlPorConfirmar.length, sqlPorConfirmar.join(', '));

// ---------------------------------------------------------------- A04 Desenho inseguro
registar('A04', 'ALTO', 'Limite de tentativas de login', /limitador\.bloqueado/.test(lerMod('src/modulos/acesso/servidor/contas')));
registar('A04', 'ALTO', 'Proteção CSRF em escritas (cabeçalho + origem)', /x-tradeflow/.test(lerMod('src/nucleo/servidor/rota')) && /Origem recusada/.test(lerMod('src/nucleo/servidor/rota')));
registar('A04', 'MEDIO', 'Limite de login partilhado entre servidores (necessário na Vercel)', /store|db/.test(lerMod('src/modulos/acesso/servidor/sessoes').split('criarLimitador')[1] ?? ''),
  'O limitador está na memória do processo: na Vercel cada instância conta à parte. Passa para a base na migração para Turso.');
registar('A04', 'ALTO', 'Tamanho máximo dos envios', /limite = 1_000_000/.test(lerMod('src/nucleo/servidor/rota')) && /1\.5|1_500_000|1500000/.test(lerMod('src/nucleo/servidor/arquivos')));

// ---------------------------------------------------------------- A05 Configuração
for (const c of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) registar('A05', c === 'Content-Security-Policy' ? 'ALTO' : 'MEDIO', `Cabeçalho ${c}`, cfg.includes(c));
registar('A05', 'MEDIO', 'Sem anúncio da tecnologia (X-Powered-By)', /poweredByHeader:\s*false/.test(cfg));
registar('A05', 'ALTO', 'Sem mapas de código-fonte no navegador em produção', !/productionBrowserSourceMaps:\s*true/.test(cfg));
const ignorados = ler('.gitignore');
registar('A05', 'CRITICO', '.env e dados fora do repositório', /^\.env$/m.test(ignorados) && /^data\/?$/m.test(ignorados));
registar('A05', 'CRITICO', 'Dados reais do Base44 (clientes, telefones, NIF) fora do repositório', /^\/?seed\/base44\/?$/m.test(ignorados));
const erros500 = lerMod('src/nucleo/servidor/rota');
registar('A05', 'ALTO', 'Erros internos não mostram detalhes ao utilizador', /Erro interno \(ref\./.test(erros500) && !/e\.stack/.test(erros500.split('catch (e)')[1] ?? ''));

// ---------------------------------------------------------------- A06 Componentes vulneráveis
registar('A06', 'ALTO', 'package-lock.json presente (versões fixas)', fs.existsSync('package-lock.json'));
if (!RAPIDA) {
  const r = correr('npm', ['audit', '--omit=dev', '--json']);
  let det = null;
  try { det = JSON.parse(r.stdout).metadata?.vulnerabilities; } catch { /* sem rede */ }
  if (det) registar('A06', (det.critical || det.high) ? 'ALTO' : 'MEDIO', 'Dependências sem vulnerabilidades altas/críticas (npm audit)', !(det.critical || det.high) && !det.moderate,
    `críticas ${det.critical}, altas ${det.high}, moderadas ${det.moderate}, baixas ${det.low}`);
  else registar('A06', 'MEDIO', 'npm audit', false, 'Não foi possível consultar o registo do npm (sem rede?). Repetir.');
}

// ---------------------------------------------------------------- A07 Autenticação
registar('A07', 'ALTO', 'Senha com pelo menos 8 caracteres', /length < 8/.test(lerMod('src/modulos/acesso/servidor/senha')));
const dur = Number((/DURACAO_MS = (\d+) \* 60 \* 60 \* 1000/.exec(lerMod('src/modulos/acesso/servidor/sessoes')) ?? [])[1]);
registar('A07', 'MEDIO', 'Sessão expira em 24 h ou menos', dur > 0 && dur <= 24, `${dur || '?'} h`);
registar('A07', 'ALTO', 'Senha temporária obrigatoriamente trocada no primeiro acesso', /TROCAR_SENHA/.test(aut));

// ---------------------------------------------------------------- A08 Integridade
const workflows = ficheiros('.github/workflows');
const naoFixadas = procurar(workflows, /uses:\s*[^@\s]+@(?![0-9a-f]{40})/);
registar('A08', 'MEDIO', 'Ações do GitHub fixadas por commit', !naoFixadas.length, naoFixadas.length ? `${naoFixadas.length} referências por etiqueta (ex.: @v4)` : '');
registar('A08', 'ALTO', 'Esquema da base imutável depois de aplicado (SHA-256)', /foi alterado depois de aplicado/.test(lerMod('src/nucleo/servidor/store-sqlite')));

// ---------------------------------------------------------------- A09 Registos e monitorização
registar('A09', 'ALTO', 'Auditoria e histórico de alterações ativos', Boolean(lerMod('src/nucleo/servidor/auditoria')) && /historico_registros/.test(lerMod('src/nucleo/servidor/registros') + lerMod('src/nucleo/servidor/auditoria')));

// ---------------------------------------------------------------- A10 SSRF
const fetchServidor = procurar(servidor, /\bfetch\(/);
registar('A10', 'ALTO', 'Servidor não faz pedidos a endereços vindos do utilizador', !fetchServidor.length, fetchServidor.join(', '));

// ---------------------------------------------------------------- Segredos no repositório
const SEGREDOS = [/sk-[A-Za-z0-9_-]{20,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /gh[pousr]_[A-Za-z0-9]{30,}/, /xox[baprs]-[A-Za-z0-9-]{10,}/, /eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/];
const repo = ficheiros('.').filter((f) => !/\.(png|jpe?g|webp|ico|zip|db)$/.test(f) && fs.statSync(f).size < 2_000_000 && !f.startsWith(path.join('seed', '')));
const achados = repo.flatMap((f) => (SEGREDOS.some((r) => r.test(ler(f))) ? [f] : []));
registar('SEGREDOS', 'CRITICO', 'Nenhuma chave ou token no repositório', !achados.length, achados.join(', '));
const senhasSoltas = repo.filter((f) => /PRIMEIRO-ACESSO\.txt$/.test(f) || (/^\.env(\..+)?$/.test(path.basename(f)) && path.basename(f) !== '.env.example'));
registar('SEGREDOS', 'CRITICO', 'Sem ficheiros de senhas ou .env no repositório', !senhasSoltas.length, senhasSoltas.join(', '));

// ---------------------------------------------------------------- Testes (permissões e isolamento entre empresas)
if (!RAPIDA) {
  const r = correr('npm', ['test']);
  const m = /# fail (\d+)/.exec(r.stdout);
  registar('TESTES', 'CRITICO', 'Testes (permissões, isolamento entre empresas, fila offline, regras de negócio)', r.status === 0, m ? `${m[1]} falhas` : (r.stderr || '').slice(0, 300));
}

// ---------------------------------------------------------------- Relatório
const hoje = new Date(Date.now() + 3600000).toISOString().slice(0, 10); // Luanda
const falhas = resultados.filter((r) => !r.ok);
const bloqueiam = falhas.filter((r) => r.severidade === 'CRITICO' || r.severidade === 'ALTO');
const linha = (r) => `| ${r.ok ? '✅' : '❌'} | ${r.owasp} | ${r.severidade} | ${r.titulo} | ${(r.detalhe || '').replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 300)} |`;
const relatorio = [
  `# Auditoria de segurança — ${hoje}${RAPIDA ? ' (rápida)' : ''}`,
  '',
  `Resultado: **${bloqueiam.length ? 'REPROVADA' : 'APROVADA'}** — ${resultados.length - falhas.length}/${resultados.length} verificações aprovadas; ${bloqueiam.length} falha(s) crítica(s)/alta(s); ${falhas.length - bloqueiam.length} média(s).`,
  '',
  '| | Área | Gravidade | Verificação | Detalhe |',
  '|---|---|---|---|---|',
  ...falhas.map(linha),
  ...resultados.filter((r) => r.ok).map(linha),
  '',
  'Áreas: REGRAS = regras e decisões permanentes; A01–A10 = OWASP Top 10; SEGREDOS; TESTES.',
].join('\n');

if (!RAPIDA) {
  fs.mkdirSync('docs/auditorias', { recursive: true });
  fs.writeFileSync(path.join('docs', 'auditorias', `${hoje}.md`), `${relatorio}\n`);
}
for (const r of falhas) console.error(`${bloqueiam.includes(r) ? '✗' : '⚠'} [${r.owasp}/${r.severidade}] ${r.titulo}${r.detalhe ? ` — ${r.detalhe.split('\n')[0].slice(0, 200)}` : ''}`);
console.log(`${bloqueiam.length ? '✗' : '✓'} Auditoria de segurança${RAPIDA ? ' (rápida)' : ''}: ${resultados.length - falhas.length}/${resultados.length} aprovadas${RAPIDA ? '' : ` · relatório em docs/auditorias/${hoje}.md`}`);
process.exit(bloqueiam.length ? 1 : 0);
