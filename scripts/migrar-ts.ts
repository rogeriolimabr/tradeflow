// Migração gradual para TypeScript (decisão D14).
// Uso: node scripts/migrar-ts.ts <ficheiro.js|jsx> [...]
//   · renomeia para .ts/.tsx (o conteúdo é depois tipado à mão: nada de any);
//   · corrige os imports relativos que apontavam para o ficheiro antigo (src, scripts, tests);
//   · baixa a catraca JS_RESTANTES em scripts/decisoes.js para o novo número.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const PASTAS = ['src', 'scripts', 'tests'];
const BLOQUEADOS = new Set([path.join('scripts', 'regras.js'), path.join('scripts', 'guardiao-regras.js')]);

function todos(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : todos(p);
    return [p];
  });
}

function migrar(relativo: string): string {
  const origem = path.normalize(relativo);
  if (BLOQUEADOS.has(origem)) throw new Error(`${origem} é um verificador bloqueado: não se migra.`);
  if (!/\.(js|jsx)$/.test(origem) || !fs.existsSync(origem)) throw new Error(`Não encontrado ou já migrado: ${origem}`);
  const destino = origem.replace(/\.js$/, '.ts').replace(/\.jsx$/, '.tsx');
  fs.renameSync(origem, destino);
  const antigoAbs = path.resolve(RAIZ, origem);
  const novoNome = path.basename(destino);
  for (const f of PASTAS.flatMap(todos).filter((x) => /\.(m?[jt]sx?)$/.test(x))) {
    const texto = fs.readFileSync(f, 'utf8');
    const novo = texto.replace(/((?:from|import)\s*\(?\s*['"])(\.{1,2}\/[^'"]+)(['"])/g, (inteiro: string, antes: string, especificador: string, depois: string) => {
      const alvo = path.resolve(path.dirname(path.resolve(RAIZ, f)), especificador);
      if (alvo !== antigoAbs) return inteiro;
      return `${antes}${especificador.replace(/[^/]+$/, novoNome)}${depois}`;
    });
    if (novo !== texto) fs.writeFileSync(f, novo);
  }
  return destino;
}

const alvos = process.argv.slice(2);
if (!alvos.length) {
  console.error('Uso: node scripts/migrar-ts.ts <ficheiro.js|jsx> [...]');
  process.exit(1);
}
for (const a of alvos) console.log(`✓ ${a} → ${migrar(a)}`);

const restantes = PASTAS.flatMap(todos).filter((f) => /\.(js|jsx|mjs)$/.test(f) && !BLOQUEADOS.has(f)).length;
const decisoes = path.join('scripts', 'decisoes.js');
fs.writeFileSync(decisoes, fs.readFileSync(decisoes, 'utf8').replace(/^const JS_RESTANTES = \d+;/m, `const JS_RESTANTES = ${restantes};`));
console.log(`JavaScript restante: ${restantes} ficheiros (catraca atualizada). Agora tipar à mão e correr npm run verificar.`);
