// Réplica local + base central Turso (decisão D11). Na Vercel o disco é só de leitura e cada instância
// arranca vazia: guarda-se uma cópia SQLite em /tmp, que é a mesma do Termux (mesmas regras, triggers,
// únicos e chaves estrangeiras), e a base central no Turso é a fonte da verdade.
//
//  · Arranque: aplica no Turso os ficheiros de esquema em falta e copia tudo para a base local.
//  · Cada pedido: antes, puxa o que outras instâncias mudaram (tf_alteracoes desde o último seq);
//    depois, envia num só lote atómico as escritas que o pedido fez localmente.
//  · Se o Turso recusar o lote, o pedido falha e a cópia local é refeita do zero no pedido seguinte.
//
// O resto do sistema continua síncrono: lê e grava no SQLite local como sempre.
import { AsyncLocalStorage } from 'node:async_hooks';
import type { SQLInputValue } from 'node:sqlite';
import { z } from 'zod';
import type { Escrita, StoreSqlite } from './store-sqlite.ts';

export type LinhaRemota = Record<string, SQLInputValue>;
export type Instrucao = { sql: string; args: SQLInputValue[] };

/** O que a réplica precisa da base central. Turso em produção; outra base SQLite nos testes. */
export interface Remoto {
  consultar(sql: string, args?: SQLInputValue[]): Promise<LinhaRemota[]>;
  /** Executa tudo numa transação: ou entra tudo, ou nada. */
  lote(instrucoes: readonly Instrucao[]): Promise<void>;
  /** Script com várias instruções (ficheiros de esquema). */
  script(sql: string): Promise<void>;
}

const ValorRemoto = z.union([z.string(), z.number(), z.bigint(), z.null(), z.instanceof(Uint8Array)]);
const LinhasRemotas = z.array(z.record(z.string(), ValorRemoto));
const Alteracao = z.object({ seq: z.coerce.number().int(), tabela: z.string(), registro_id: z.string().nullable() });

/** Linhas vindas de fora passam por Zod antes de entrar no sistema (D14). */
// tipo-unknown: resultado de uma biblioteca externa, ainda sem forma conhecida.
export function linhasValidadas(valor: unknown): LinhaRemota[] {
  return LinhasRemotas.parse(valor);
}

/** Ligação ao Turso pela API HTTP (@tursodatabase/serverless): funciona em funções da Vercel. */
export async function remotoTurso(url: string, authToken: string): Promise<Remoto> {
  const { connect } = await import('@tursodatabase/serverless');
  const ligacao = connect({ url, authToken });
  return {
    async consultar(sql, args = []) {
      // tipo-unknown: a biblioteca devolve linhas sem tipo; linhasValidadas dá-lhes forma.
      const linhas: unknown = await ligacao.all(sql, ...args);
      return linhasValidadas(linhas);
    },
    async lote(instrucoes) {
      if (instrucoes.length) await ligacao.batch(instrucoes.map((i) => ({ sql: i.sql, args: [...i.args] })), 'write');
    },
    async script(sql) {
      await ligacao.exec(sql);
    },
  };
}

const LIMITE_ALTERACOES = 2000;
const POR_CONSULTA = 200;

// Escritas de cada pedido ficam separadas mesmo com pedidos em simultâneo na mesma instância.
const escritasDoPedido = new AsyncLocalStorage<Escrita[]>();

export class Replica {
  private ultimoSeq = 0;
  private copiaTotalPendente = true;
  private emCurso: Promise<void> | null = null;
  /** Escritas feitas fora de um pedido (arranque, limpezas periódicas): seguem com o próximo pedido. */
  private readonly foraDePedido: Escrita[] = [];

  private readonly store: StoreSqlite;
  private readonly remoto: Remoto;

  constructor(store: StoreSqlite, remoto: Remoto) {
    this.store = store;
    this.remoto = remoto;
    store.aoEscrever((e) => (escritasDoPedido.getStore() ?? this.foraDePedido).push(e));
  }

  /** Aplica no Turso, por ordem, os ficheiros de esquema que ainda lá não estão. */
  async prepararEsquemaRemoto(): Promise<void> {
    await this.remoto.script('CREATE TABLE IF NOT EXISTS esquema_versoes (arquivo TEXT PRIMARY KEY, sha256 TEXT NOT NULL, aplicado_em TEXT NOT NULL)');
    const aplicados = new Map((await this.remoto.consultar('SELECT arquivo, sha256 FROM esquema_versoes')).map((l) => [String(l.arquivo), String(l.sha256)]));
    for (const [arquivo, sql, sha] of this.store.ficheirosEsquema()) {
      const ja = aplicados.get(arquivo);
      if (ja !== undefined) {
        if (ja !== sha) throw new Error(`db/esquema/${arquivo} difere do que está aplicado no Turso. Não altere ficheiros de esquema: crie um novo.`);
        continue;
      }
      try {
        await this.remoto.script(sql);
      } catch (erro) {
        // Outra instância a arrancar ao mesmo tempo pode já ter aplicado este ficheiro (um ALTER TABLE ADD COLUMN
        // repetido dá "duplicate column name"). Se ela o registar com o mesmo sha, segue; senão o erro é real.
        if (await this.registadoPorOutra(arquivo, sha)) continue;
        throw erro;
      }
      // INSERT OR IGNORE: duas instâncias a arrancar ao mesmo tempo podem aplicar o mesmo ficheiro (os
      // ficheiros usam IF NOT EXISTS); a segunda só confirma que o registado é igual.
      await this.remoto.lote([{ sql: 'INSERT OR IGNORE INTO esquema_versoes (arquivo, sha256, aplicado_em) VALUES (?, ?, ?)', args: [arquivo, sha, new Date().toISOString()] }]);
      const [registado] = await this.remoto.consultar('SELECT sha256 FROM esquema_versoes WHERE arquivo = ?', [arquivo]);
      if (String(registado?.sha256) !== sha) throw new Error(`db/esquema/${arquivo} difere do que está aplicado no Turso.`);
    }
  }

  /** Tempo de espera (ms) entre consultas a esquema_versoes quando um ficheiro falha por concorrência. */
  static esperaEsquemaMs = 500;

  private async registadoPorOutra(arquivo: string, sha: string): Promise<boolean> {
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const [registado] = await this.remoto.consultar('SELECT sha256 FROM esquema_versoes WHERE arquivo = ?', [arquivo]);
      if (registado) {
        if (String(registado.sha256) !== sha) throw new Error(`db/esquema/${arquivo} difere do que está aplicado no Turso.`);
        return true;
      }
      await new Promise((r) => setTimeout(r, Replica.esperaEsquemaMs));
    }
    return false;
  }

  /** Corre fn como um pedido: as escritas que ele fizer na base local vão para `escritas`. */
  static noPedido<T>(escritas: Escrita[], fn: () => Promise<T>): Promise<T> {
    return escritasDoPedido.run(escritas, fn);
  }

  /** Atualiza a cópia local com o que mudou no Turso. Pedidos em simultâneo partilham a mesma atualização. */
  async puxar(): Promise<void> {
    while (this.emCurso) await this.emCurso;
    this.emCurso = (this.copiaTotalPendente ? this.copiaTotal() : this.alteracoes()).finally(() => { this.emCurso = null; });
    await this.emCurso;
  }

  /** Envia ao Turso, numa só transação, as escritas do pedido (e as que ficaram de fora de pedidos). */
  async empurrar(escritas: readonly Escrita[]): Promise<void> {
    const todas = [...this.foraDePedido.splice(0), ...escritas];
    if (!todas.length) return;
    const instrucoes: Instrucao[] = todas.flatMap((e) => [
      { sql: e.sql, args: e.args },
      { sql: 'INSERT INTO tf_alteracoes (tabela, registro_id) VALUES (?, ?)', args: [e.tabela, e.id] },
    ]);
    try {
      await this.remoto.lote(instrucoes);
    } catch (e) {
      this.copiaTotalPendente = true; // a cópia local tem escritas que o Turso recusou: refazer do zero
      throw e;
    }
  }

  private async copiaTotal(): Promise<void> {
    const [topo] = await this.remoto.consultar('SELECT COALESCE(MAX(seq), 0) AS seq FROM tf_alteracoes');
    const seq = Number(topo?.seq ?? 0);
    const tabelas = this.store.tabelasDeDados();
    const dados = new Map<string, LinhaRemota[]>();
    for (const t of tabelas) dados.set(t, await this.remoto.consultar(`SELECT * FROM ${t}`)); // sql-seguro: nomes vêm do sqlite_master local
    this.aplicar(dados, new Map());
    this.ultimoSeq = seq;
    this.copiaTotalPendente = false;
  }

  private async alteracoes(): Promise<void> {
    const lidas = (await this.remoto.consultar('SELECT seq, tabela, registro_id FROM tf_alteracoes WHERE seq > ? ORDER BY seq LIMIT ?', [this.ultimoSeq, LIMITE_ALTERACOES + 1]))
      .map((l) => Alteracao.parse(l));
    if (!lidas.length) return;
    if (lidas.length > LIMITE_ALTERACOES) {
      await this.copiaTotal();
      return;
    }
    const conhecidas = new Set(this.store.tabelasDeDados());
    const inteiras = new Set<string>();
    const ids = new Map<string, Set<string>>();
    for (const a of lidas) {
      if (!conhecidas.has(a.tabela)) continue;
      if (a.registro_id === null) inteiras.add(a.tabela);
      else ids.set(a.tabela, (ids.get(a.tabela) ?? new Set()).add(a.registro_id));
    }
    const dados = new Map<string, LinhaRemota[]>();
    for (const t of inteiras) dados.set(t, await this.remoto.consultar(`SELECT * FROM ${t}`)); // sql-seguro: só tabelas do sqlite_master local
    const porId = new Map<string, { ids: string[]; linhas: LinhaRemota[] }>();
    for (const [t, conjunto] of ids) {
      if (inteiras.has(t)) continue;
      const lista = [...conjunto];
      const linhas: LinhaRemota[] = [];
      for (let i = 0; i < lista.length; i += POR_CONSULTA) {
        const parte = lista.slice(i, i + POR_CONSULTA);
        // sql-seguro: tabela conferida contra o sqlite_master local; ids vão em parâmetros
        linhas.push(...await this.remoto.consultar(`SELECT * FROM ${t} WHERE id IN (${parte.map(() => '?').join(', ')})`, parte));
      }
      porId.set(t, { ids: lista, linhas });
    }
    this.aplicar(dados, porId);
    this.ultimoSeq = lidas[lidas.length - 1]?.seq ?? this.ultimoSeq;
  }

  /** Aplica na base local, de uma vez e sem registar como escrita nova. */
  private aplicar(inteiras: ReadonlyMap<string, LinhaRemota[]>, porId: ReadonlyMap<string, { ids: string[]; linhas: LinhaRemota[] }>): void {
    if (!inteiras.size && !porId.size) return;
    const db = this.store.db;
    this.store.semRegisto(() => {
      db.exec('PRAGMA foreign_keys = OFF');
      db.exec('BEGIN IMMEDIATE');
      try {
        const soAcrescentar = this.tabelasSoAcrescentar();
        for (const [t, linhas] of inteiras) {
          // Tabelas imutáveis (auditoria, histórico): nunca se apaga; só entram as linhas que faltam.
          if (soAcrescentar.has(t)) { this.inserirLinhas(t, linhas, true); continue; }
          db.prepare(`DELETE FROM ${t}`).run(); // sql-seguro: tabela do sqlite_master local
          this.inserirLinhas(t, linhas);
        }
        for (const [t, { ids, linhas }] of porId) {
          // A instância que gravou a linha também a recebe de volta pelo tf_alteracoes: numa tabela imutável
          // apagar e reinserir dispara o gatilho de imutabilidade. Como essas linhas nunca mudam, basta ignorar as que já existem.
          if (soAcrescentar.has(t)) { this.inserirLinhas(t, linhas, true); continue; }
          for (let i = 0; i < ids.length; i += POR_CONSULTA) {
            const parte = ids.slice(i, i + POR_CONSULTA);
            db.prepare(`DELETE FROM ${t} WHERE id IN (${parte.map(() => '?').join(', ')})`).run(...parte); // sql-seguro: idem; ids em parâmetros
          }
          this.inserirLinhas(t, linhas);
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        db.exec('PRAGMA foreign_keys = ON');
      }
    });
    this.store.recarregarColecoes([...inteiras.keys(), ...porId.keys()]);
  }

  /** Tabelas com gatilho que impede apagar (ex.: auditoria, histórico): na réplica só recebem linhas novas. */
  private tabelasSoAcrescentar(): Set<string> {
    const gatilhos = this.store.db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL").all();
    const tabelas = new Set<string>();
    for (const g of gatilhos) {
      const sql = String(g.sql);
      const m = /BEFORE\s+DELETE\s+ON\s+([a-z_][a-z0-9_]*)/i.exec(sql); // nosemgrep: regex_dos — regex linear sobre o esquema local
      if (m?.[1] && /RAISE\s*\(\s*ABORT/i.test(sql)) tabelas.add(m[1]); // nosemgrep: regex_dos — idem
    }
    return tabelas;
  }

  private inserirLinhas(tabela: string, linhas: readonly LinhaRemota[], ignorarExistentes = false): void {
    if (!linhas.length) return;
    if (!/^[a-z_][a-z0-9_]*$/.test(tabela)) throw new Error(`Nome de tabela inválido: ${tabela}`); // nosemgrep: regex_dos — regex fixa e linear de identificador de tabela
    // Só colunas normais (as geradas são calculadas pela própria base).
    // sql-seguro: tabela validada acima e vinda do sqlite_master local
    const normais = new Set(this.store.db.prepare(`PRAGMA table_xinfo(${tabela})`).all().filter((c) => Number(c.hidden) === 0).map((c) => String(c.name)));
    for (const linha of linhas) {
      const cols = Object.keys(linha).filter((c) => normais.has(c));
      // sql-seguro: colunas conferidas contra o PRAGMA local; valores em parâmetros
      this.store.db.prepare(`INSERT ${ignorarExistentes ? 'OR IGNORE ' : ''}INTO ${tabela} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...cols.map((c) => linha[c] ?? null));
    }
  }
}
