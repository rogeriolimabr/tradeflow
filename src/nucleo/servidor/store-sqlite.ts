// Armazenamento em SQLite (node:sqlite — vem dentro do Node, sem dependências nativas; corre no Termux).
// Mesma interface do armazenamento anterior: o resto do núcleo não precisa de saber qual é.
//
// - A base de dados é a fonte da verdade: tipos, únicos, chaves estrangeiras e triggers de
//   db/esquema/*.sql protegem os dados mesmo que o código tenha um erro.
// - Leituras de cadastros vêm de uma cópia em memória (rápido no telemóvel), atualizada a cada escrita.
// - Esquema versionado: cada ficheiro de db/esquema é aplicado uma vez e não pode ser alterado depois.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DatabaseSync as BaseSqlite, SQLInputValue, SQLOutputValue } from 'node:sqlite';
import type { Registro, Valor, ValorJson } from '../tipos.ts';
import { ErroHttp, ehErroHttp } from './http.ts';

// O Node 22 avisa que o SQLite embutido é "experimental" a cada arranque; é estável o bastante
// para este uso e o aviso só confunde quem lê o terminal no Termux. Outros avisos continuam a aparecer.
const avisosOriginais = process.listeners('warning');
process.removeAllListeners('warning');
process.on('warning', (w: Error) => {
  if (w?.name === 'ExperimentalWarning' && /SQLite/i.test(w.message)) return;
  for (const f of avisosOriginais) f(w);
});

let ClasseSqlite: typeof BaseSqlite;
try {
  ({ DatabaseSync: ClasseSqlite } = await import('node:sqlite'));
} catch {
  throw new Error('Este Node não tem SQLite embutido. Precisa do Node 22.18 ou mais recente (Termux: pkg upgrade && pkg install nodejs-lts).');
}

export function novoId(): string {
  return crypto.randomBytes(12).toString('hex');
}

const sha = (texto: string): string => crypto.createHash('sha256').update(texto.replace(/\r\n/g, '\n')).digest('hex');
const agora = (): string => new Date().toISOString();

type Linha = Record<string, SQLOutputValue>;

/** Erro do SQLite (o Node junta código e errcode à exceção). */
interface ErroSqlite extends Error {
  code?: string;
  errcode?: number;
}

/**
 * As proteções da base (únicos, triggers com mensagem, chaves estrangeiras) viram respostas 409
 * com texto claro, em vez de "erro interno". Outros erros passam como estão.
 */
// tipo-unknown: recebe o que foi apanhado num catch (pode não ser um Error).
export function recusaDaBase(e: unknown): unknown {
  if (ehErroHttp(e) || !(e instanceof Error) || (e as ErroSqlite).code !== 'ERR_SQLITE_ERROR') return e;
  const msg = String(e.message ?? '');
  if (/UNIQUE constraint failed/i.test(msg)) return new ErroHttp(409, 'Já existe um registro com estes dados: a base de dados recusou o duplicado.');
  if (/FOREIGN KEY constraint failed/i.test(msg)) return new ErroHttp(409, 'Referência a um registro que não existe (ou que ainda está a ser usado).');
  if (/CHECK constraint failed/i.test(msg)) return new ErroHttp(422, 'Dados recusados pela base de dados (valor fora das regras).');
  if ((e as ErroSqlite).errcode === 1811) return new ErroHttp(409, msg); // RAISE(ABORT, '<mensagem>') de um trigger: já vem em português
  return e;
}

export interface OpcoesStore {
  /** Pasta com os .sql numerados. */
  esquemaDir: string;
  /** Coleções só de acréscimo, lidas direto da base (auditoria, histórico). */
  semCache?: ReadonlySet<string>;
  /** Colunas guardadas como 0/1. */
  booleanos?: (colecao: string) => ReadonlySet<string>;
  /** Colunas guardadas como texto JSON. */
  json?: Readonly<Record<string, readonly string[]>>;
}

export interface OpcoesPagina {
  filtros?: Readonly<Record<string, string | number | null | undefined>>;
  /** Restringe uma coluna a uma lista de valores (lista vazia = nada). */
  em?: Readonly<Record<string, readonly string[]>>;
  ordem?: string;
  limite?: number;
  deslocamento?: number;
}

/**
 * Uma escrita feita na base local, guardada para ser repetida noutra base (réplica Turso, D11).
 * `id` null = escrita que não identifica um registo (ex.: SQL direto): a coleção inteira é relida.
 */
export interface Escrita {
  sql: string;
  args: SQLInputValue[];
  tabela: string;
  id: string | null;
}

const ESCRITA_SQL = /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+["`]?([a-z_][a-z0-9_]*)/i;

/** Nome da tabela escrita por um SQL de escrita, ou null se o SQL não escreve. */
export function tabelaEscrita(sql: string): string | null {
  return ESCRITA_SQL.exec(sql)?.[1]?.toLowerCase() ?? null;
}

const SEM_BOOLEANOS = (): ReadonlySet<string> => new Set<string>();

/** Converte um valor da aplicação no que o SQLite guarda. */
function paraSql(v: Exclude<Valor, undefined>, ehJson: boolean): SQLInputValue {
  if (v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (ehJson || typeof v === 'object') return JSON.stringify(v);
  return v;
}

/** Converte um valor lido do SQLite num valor da aplicação (bytes não são usados pelo TradeFlow). */
function deSql(v: SQLOutputValue): Valor {
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Uint8Array) return Buffer.from(v).toString('base64');
  return v;
}

export class StoreSqlite {
  readonly arquivo: string;
  readonly esquemaDir: string;
  readonly semCache: ReadonlySet<string>;
  private readonly booleanosDe: (colecao: string) => ReadonlySet<string>;
  private readonly jsonDe: Readonly<Record<string, readonly string[]>>;
  private readonly colunas = new Map<string, Set<string>>();
  private readonly cache = new Map<string, Map<string, Registro>>();
  private emTransacao = false;
  private readonly tocadas = new Set<string>();
  private readonly dir: string | null;
  private base: BaseSqlite | null = null;
  /** Recebe cada escrita confirmada (fora de transação, ou no COMMIT). Sem ouvinte, nada é guardado. */
  private ouvinte: ((e: Escrita) => void) | null = null;
  private suspenso = 0;
  private readonly daTransacao: Escrita[] = [];

  constructor(arquivo: string, { esquemaDir, semCache = new Set<string>(), booleanos = SEM_BOOLEANOS, json = {} }: OpcoesStore) {
    this.arquivo = arquivo;
    this.esquemaDir = esquemaDir;
    this.semCache = semCache;
    this.booleanosDe = booleanos;
    this.jsonDe = json;
    this.dir = arquivo === ':memory:' ? null : path.dirname(arquivo);
  }

  /** Ligação aberta à base (usada por consultas de leitura agregadas, ex.: vistas de saldos). */
  get db(): BaseSqlite {
    if (!this.base) throw new Error('A base de dados ainda não foi aberta (abrir()).');
    return this.base;
  }

  abrir(colecoes: readonly string[]): this {
    if (this.dir) fs.mkdirSync(this.dir, { recursive: true });
    this.base = this.comCaptura(new ClasseSqlite(this.arquivo));
    this.db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    if (this.arquivo !== ':memory:') this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    this.aplicarEsquema();
    for (const nome of colecoes) {
      const info = this.db.prepare(`PRAGMA table_info(${this.ident(nome)})`).all();
      if (!info.length) throw new Error(`A coleção "${nome}" não tem tabela em db/esquema. Crie um ficheiro .sql novo com a tabela.`);
      this.colunas.set(nome, new Set(info.map((c) => String(c.name))));
      if (!this.semCache.has(nome)) this.recarregar(nome);
    }
    return this;
  }

  /** Liga (ou desliga com null) quem recebe as escritas confirmadas. */
  aoEscrever(fn: ((e: Escrita) => void) | null): void {
    this.ouvinte = fn;
  }

  /** Corre fn sem registar escritas (cópias vindas da réplica, esquema). */
  semRegisto<T>(fn: () => T): T {
    this.suspenso++;
    try {
      return fn();
    } finally {
      this.suspenso--;
    }
  }

  private registar(e: Escrita): void {
    if (!this.ouvinte || this.suspenso) return;
    if (this.emTransacao) this.daTransacao.push(e);
    else this.ouvinte(e);
  }

  /** SQL de escrita feito diretamente em `db` (módulos) também fica registado, sem id (relê a coleção). */
  private comCaptura(base: BaseSqlite): BaseSqlite {
    const preparar = base.prepare.bind(base);
    base.prepare = ((sql: string) => {
      const st = preparar(sql);
      const tabela = tabelaEscrita(sql);
      if (!tabela) return st;
      const correr = st.run.bind(st);
      st.run = ((...args: SQLInputValue[]) => {
        const r = correr(...args);
        if (args.some((a) => a !== null && typeof a === 'object' && !ArrayBuffer.isView(a))) {
          throw new Error('Escritas com parâmetros nomeados não são suportadas na réplica: use parâmetros posicionais (?).');
        }
        if (!this.diretoDoStore) this.registar({ sql, args, tabela, id: null });
        return r;
      }) as typeof st.run;
      return st;
    }) as typeof base.prepare;
    return base;
  }

  /** Verdadeiro enquanto o próprio store escreve (ele regista a escrita com o id certo). */
  private diretoDoStore = false;

  private escreverDoStore<T>(fn: () => T): T {
    this.diretoDoStore = true;
    try {
      return fn();
    } finally {
      this.diretoDoStore = false;
    }
  }

  /** Relê do disco a cópia em memória destas coleções (depois de a réplica as atualizar). */
  recarregarColecoes(nomes: Iterable<string>): void {
    for (const nome of nomes) if (this.cache.has(nome)) this.recarregar(nome);
  }

  /** Tabelas de dados da base (sem as de controlo), pela ordem do esquema. */
  tabelasDeDados(): string[] {
    return this.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('esquema_versoes', 'tf_alteracoes') ORDER BY rowid")
      .all().map((l) => String(l.name));
  }

  /** Ficheiros de esquema, por ordem: [nome, conteúdo, sha256]. */
  ficheirosEsquema(): [string, string, string][] {
    return fs.readdirSync(this.esquemaDir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort().map((f) => {
      const sql = fs.readFileSync(path.join(this.esquemaDir, f), 'utf8');
      return [f, sql, sha(sql)];
    });
  }

  /** Aplica, por ordem, os ficheiros de esquema ainda não aplicados. Recusa ficheiros alterados depois de aplicados. */
  aplicarEsquema(): void {
    this.semRegisto(() => this.aplicarEsquemaLocal());
  }

  private aplicarEsquemaLocal(): void {
    this.db.exec('CREATE TABLE IF NOT EXISTS esquema_versoes (arquivo TEXT PRIMARY KEY, sha256 TEXT NOT NULL, aplicado_em TEXT NOT NULL)');
    const aplicados = new Map(this.db.prepare('SELECT arquivo, sha256 FROM esquema_versoes').all().map((r) => [String(r.arquivo), String(r.sha256)]));
    const arquivos = fs.readdirSync(this.esquemaDir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
    for (const f of arquivos) {
      const sql = fs.readFileSync(path.join(this.esquemaDir, f), 'utf8');
      const h = sha(sql);
      if (aplicados.has(f)) {
        if (aplicados.get(f) !== h) {
          throw new Error(`db/esquema/${f} foi alterado depois de aplicado. Não altere ficheiros de esquema: crie um novo (ex.: ${String(Number(f.slice(0, 3)) + 1).padStart(3, '0')}_ajuste.sql).`);
        }
        continue;
      }
      this.db.exec('BEGIN');
      try {
        this.db.exec(sql);
        this.db.prepare('INSERT INTO esquema_versoes (arquivo, sha256, aplicado_em) VALUES (?, ?, ?)').run(f, h, agora());
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw new Error(`Falha ao aplicar db/esquema/${f}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  private ident(nome: string): string {
    if (!/^[a-z_][a-z0-9_]*$/.test(nome)) throw new Error(`Nome de coleção inválido: ${nome}`);
    return nome;
  }

  private cols(nome: string): Set<string> {
    const c = this.colunas.get(nome);
    if (!c) throw new Error(`Coleção desconhecida: ${nome}`);
    return c;
  }

  private mapa(nome: string): Map<string, Registro> {
    const m = this.cache.get(nome);
    if (!m) throw new Error(`Coleção desconhecida: ${nome}`);
    return m;
  }

  /** Objeto da aplicação -> valores das colunas. Campos começados por "_" são da interface e não se gravam. */
  private paraLinha(nome: string, registro: Readonly<Record<string, Valor>>): { nomes: string[]; valores: SQLInputValue[] } {
    const cols = this.cols(nome);
    const json = new Set(this.jsonDe[nome] ?? []);
    const nomes: string[] = [];
    const valores: SQLInputValue[] = [];
    for (const [k, v] of Object.entries(registro)) {
      if (k.startsWith('_') || v === undefined) continue;
      if (!cols.has(k)) throw new Error(`O campo "${k}" não existe na tabela "${nome}". Acrescente a coluna num ficheiro novo em db/esquema.`);
      nomes.push(k);
      valores.push(paraSql(v, json.has(k)));
    }
    return { nomes, valores };
  }

  /** Linha da base -> objeto da aplicação (0/1 -> booleano, JSON -> objeto, colunas geradas ignoradas). */
  private deLinha(nome: string, linha: Linha): Registro {
    const cols = this.cols(nome);
    const bool = this.booleanosDe(nome);
    const json = new Set(this.jsonDe[nome] ?? []);
    const r: Record<string, Valor> = {};
    for (const [k, v] of Object.entries(linha)) {
      if (!cols.has(k)) continue;
      if (v === null) r[k] = null;
      else if (bool.has(k)) r[k] = v === 1 || v === 1n;
      else if (json.has(k) && typeof v === 'string') {
        try {
          const lido: ValorJson = JSON.parse(v);
          r[k] = lido;
        } catch {
          r[k] = v;
        }
      } else r[k] = deSql(v);
    }
    return { ...r, id: String(r.id ?? '') };
  }

  private recarregar(nome: string): void {
    const mapa = new Map<string, Registro>();
    for (const linha of this.db.prepare(`SELECT * FROM ${this.ident(nome)}`).all()) {
      const r = this.deLinha(nome, linha);
      mapa.set(r.id, r);
    }
    this.cache.set(nome, mapa);
  }

  private marcar(nome: string): void {
    if (this.emTransacao) this.tocadas.add(nome);
  }

  todos(nome: string): Registro[] {
    if (this.semCache.has(nome)) return this.db.prepare(`SELECT * FROM ${this.ident(nome)}`).all().map((l) => this.deLinha(nome, l));
    return [...this.mapa(nome).values()];
  }

  obter(nome: string, id: string | null | undefined): Registro | null {
    if (id === null || id === undefined) return null;
    if (this.semCache.has(nome)) {
      const l = this.db.prepare(`SELECT * FROM ${this.ident(nome)} WHERE id = ?`).get(id);
      return l ? this.deLinha(nome, l) : null;
    }
    return this.cache.get(nome)?.get(id) ?? null;
  }

  contar(nome: string): number {
    if (this.semCache.has(nome)) return Number(this.db.prepare(`SELECT COUNT(*) n FROM ${this.ident(nome)}`).get()?.n ?? 0);
    return this.cache.get(nome)?.size ?? 0;
  }

  /** Página filtrada por igualdade, para coleções grandes (auditoria). */
  pagina(nome: string, { filtros = {}, em = {}, ordem = '-id', limite = 30, deslocamento = 0 }: OpcoesPagina = {}): { itens: Registro[]; total: number } {
    const cols = this.cols(nome);
    const onde: string[] = [];
    const params: SQLInputValue[] = [];
    for (const [k, v] of Object.entries(filtros)) {
      if (v === undefined || v === null || v === '') continue;
      if (!cols.has(k)) throw new Error(`Filtro inválido: ${k}`);
      onde.push(`${k} = ?`);
      params.push(v);
    }
    for (const [k, lista] of Object.entries(em)) {
      if (!cols.has(k)) throw new Error(`Filtro inválido: ${k}`);
      if (!lista.length) { onde.push('0 = 1'); continue; }
      onde.push(`${k} IN (${lista.map(() => '?').join(', ')})`);
      params.push(...lista);
    }
    const campoOrdem = ordem.replace(/^-/, '');
    if (!cols.has(campoOrdem)) throw new Error(`Ordenação inválida: ${campoOrdem}`);
    const where = onde.length ? `WHERE ${onde.join(' AND ')}` : '';
    // sql-seguro: where só tem colunas validadas (cols) com '?'; valores vão em params
    const total = Number(this.db.prepare(`SELECT COUNT(*) n FROM ${this.ident(nome)} ${where}`).get(...params)?.n ?? 0);
    // sql-seguro: campoOrdem conferido contra as colunas da tabela; direção só ASC/DESC
    const linhas = this.db.prepare(`SELECT * FROM ${this.ident(nome)} ${where} ORDER BY ${campoOrdem} ${ordem.startsWith('-') ? 'DESC' : 'ASC'} LIMIT ? OFFSET ?`)
      .all(...params, limite, deslocamento);
    return { itens: linhas.map((l) => this.deLinha(nome, l)), total };
  }

  inserir(nome: string, registro: Readonly<Record<string, Valor>>): Registro {
    const id = typeof registro.id === 'string' && registro.id ? registro.id : novoId();
    const r: Registro = { ...registro, id };
    const { nomes, valores } = this.paraLinha(nome, r);
    this.marcar(nome);
    // sql-seguro: nomes de colunas vêm do esquema (paraLinha recusa colunas inexistentes); valores com '?'
    const sqlIns = `INSERT INTO ${this.ident(nome)} (${nomes.join(', ')}) VALUES (${nomes.map(() => '?').join(', ')})`;
    this.escreverDoStore(() => this.db.prepare(sqlIns).run(...valores));
    this.registar({ sql: sqlIns, args: valores, tabela: nome, id });
    if (this.semCache.has(nome)) return r;
    const lida = this.db.prepare(`SELECT * FROM ${this.ident(nome)} WHERE id = ?`).get(id);
    if (!lida) throw new Error(`Registro ${id} não ficou gravado em ${nome}.`);
    const linha = this.deLinha(nome, lida);
    this.mapa(nome).set(id, linha);
    return linha;
  }

  substituir<R extends Registro>(nome: string, registro: R): R {
    const { nomes, valores } = this.paraLinha(nome, registro);
    const sets = nomes.filter((n) => n !== 'id');
    this.marcar(nome);
    // sql-seguro: colunas vêm do esquema (paraLinha); valores e id com '?'
    const sqlUpd = `UPDATE ${this.ident(nome)} SET ${sets.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`;
    const argsUpd: SQLInputValue[] = [...sets.map((n) => valores[nomes.indexOf(n)] ?? null), registro.id];
    const r = this.escreverDoStore(() => this.db.prepare(sqlUpd).run(...argsUpd));
    if (Number(r.changes) !== 1) throw new Error(`Registro ${registro.id} não existe em ${nome}.`);
    this.registar({ sql: sqlUpd, args: argsUpd, tabela: nome, id: registro.id });
    if (!this.semCache.has(nome)) {
      const linha = this.db.prepare(`SELECT * FROM ${this.ident(nome)} WHERE id = ?`).get(registro.id);
      if (linha) this.mapa(nome).set(registro.id, this.deLinha(nome, linha));
    }
    return registro;
  }

  remover(nome: string, id: string): boolean {
    this.marcar(nome);
    const sqlDel = `DELETE FROM ${this.ident(nome)} WHERE id = ?`;
    const r = this.escreverDoStore(() => this.db.prepare(sqlDel).run(id));
    if (!this.semCache.has(nome)) this.mapa(nome).delete(id);
    if (Number(r.changes) > 0) this.registar({ sql: sqlDel, args: [id], tabela: nome, id });
    return Number(r.changes) > 0;
  }

  /** Executa fn() de forma atómica: ou tudo fica gravado, ou nada. Aceita chamadas encaixadas. */
  transacao<T>(fn: () => T): T {
    if (this.emTransacao) return fn();
    this.emTransacao = true;
    this.tocadas.clear();
    this.daTransacao.length = 0;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      this.emTransacao = false;
      const confirmadas = this.daTransacao.splice(0);
      for (const e of confirmadas) this.ouvinte?.(e);
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      this.daTransacao.length = 0;
      for (const nome of this.tocadas) if (!this.semCache.has(nome)) this.recarregar(nome);
      throw recusaDaBase(e);
    } finally {
      this.emTransacao = false;
      this.tocadas.clear();
    }
  }

  /** Dentro de uma transação, só confere chaves estrangeiras no fim (cargas com referências cruzadas). */
  adiarChavesEstrangeiras(): void {
    if (!this.emTransacao) throw new Error('adiarChavesEstrangeiras() só dentro de transacao().');
    this.db.exec('PRAGMA defer_foreign_keys = ON');
  }

  /** As escritas já são imediatas; mantido por compatibilidade (encerramento, scripts). */
  gravarTudo(): void {
    if (this.base && this.arquivo !== ':memory:') this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  /** Cópia diária consistente da base em data/backups/AAAA-MM-DD/tradeflow.db (últimos N dias). */
  backupDiario(manter = 7): string | null {
    if (!this.dir) return null;
    const raiz = path.join(this.dir, 'backups');
    const pasta = path.join(raiz, new Date().toISOString().slice(0, 10));
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, path.basename(this.arquivo));
    fs.rmSync(destino, { force: true });
    this.db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
    const dias = fs.readdirSync(raiz).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    for (const antigo of dias.slice(0, Math.max(0, dias.length - manter))) fs.rmSync(path.join(raiz, antigo), { recursive: true, force: true });
    return pasta;
  }

  fechar(): void {
    this.base?.close();
  }
}
