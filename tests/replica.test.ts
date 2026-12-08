// Réplica local + base central (D11): cada instância grava localmente e envia ao "Turso"; as outras puxam.
// O Turso é simulado por outra base SQLite em memória com a mesma interface (Remoto).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { Replica, linhasValidadas, type Remoto } from '../src/nucleo/servidor/replica.ts';
import type { Escrita, StoreSqlite } from '../src/nucleo/servidor/store-sqlite.ts';

function remotoEmMemoria(): Remoto & { db: DatabaseSync } {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return {
    db,
    async consultar(sql: string, args: SQLInputValue[] = []) {
      return linhasValidadas(db.prepare(sql).all(...args));
    },
    async lote(instrucoes) {
      db.exec('BEGIN');
      try {
        for (const i of instrucoes) db.prepare(i.sql).run(...i.args);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    async script(sql: string) {
      db.exec(sql);
    },
  };
}

const config = { raiz: process.cwd(), dadosDir: '/tmp' };
const agora = new Date().toISOString();
const empresa = (id: string, nome: string) => ({ id, nome, criado_em: agora, atualizado_em: agora });

async function instancia(remoto: Remoto): Promise<{ store: StoreSqlite; replica: Replica }> {
  const store = criarArmazenamento(config, ':memory:');
  const replica = new Replica(store, remoto);
  await replica.prepararEsquemaRemoto();
  await replica.puxar();
  return { store, replica };
}

/** Faz fn como um pedido e envia ao remoto o que ele gravou. */
async function pedido(i: { replica: Replica }, fn: () => void): Promise<void> {
  const escritas: Escrita[] = [];
  await Replica.noPedido(escritas, async () => fn());
  await i.replica.empurrar(escritas);
}

test('o esquema é aplicado no remoto uma vez e recusado se um ficheiro mudar', async () => {
  const remoto = remotoEmMemoria();
  await instancia(remoto);
  await instancia(remoto); // segunda instância: nada a aplicar
  const n = Number(remoto.db.prepare('SELECT COUNT(*) n FROM esquema_versoes').get()?.n ?? 0);
  assert.ok(n >= 10);
  remoto.db.prepare("UPDATE esquema_versoes SET sha256 = 'x' WHERE arquivo = '000_nucleo.sql'").run();
  await assert.rejects(instancia(remoto), /difere do que está aplicado no Turso/);
});

test('duas instâncias a arrancar juntas: o ficheiro que a outra já aplicou não derruba o arranque', async () => {
  Replica.esperaEsquemaMs = 5;
  const remoto = remotoEmMemoria();
  await instancia(remoto);
  const [ultimo] = criarArmazenamento(config, ':memory:').ficheirosEsquema().slice(-1);
  assert.ok(ultimo);
  const [arquivo, , sha] = ultimo;
  // Simula a corrida: a outra instância já correu o SQL e regista-o logo a seguir ao nosso erro.
  remoto.db.prepare('DELETE FROM esquema_versoes WHERE arquivo = ?').run(arquivo);
  const original = remoto.script.bind(remoto);
  remoto.script = async (sql: string) => {
    if (!sql.startsWith('CREATE TABLE IF NOT EXISTS esquema_versoes')) {
      setTimeout(() => remoto.db.prepare('INSERT INTO esquema_versoes VALUES (?, ?, ?)').run(arquivo, sha, agora), 10);
      throw new Error('SQLite error: duplicate column name: x');
    }
    await original(sql);
  };
  await instancia(remoto);
  // Sem ninguém a registar, o erro é real e o arranque falha.
  remoto.db.prepare('DELETE FROM esquema_versoes WHERE arquivo = ?').run(arquivo);
  remoto.script = async (sql: string) => {
    if (!sql.startsWith('CREATE TABLE IF NOT EXISTS esquema_versoes')) throw new Error('SQLite error: duplicate column name: x');
    await original(sql);
  };
  await assert.rejects(instancia(remoto), /duplicate column name/);
});

test('o que uma instância grava, a outra vê depois de puxar (inserir, alterar, remover)', async () => {
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const b = await instancia(remoto);
  await pedido(a, () => { a.store.inserir('empresas', empresa('e1', 'Olive')); });
  assert.equal(b.store.obter('empresas', 'e1'), null);
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', 'e1')?.['nome'], 'Olive');

  await pedido(a, () => { a.store.substituir('empresas', { ...empresa('e1', 'Olive Oil'), versao: 2 }); });
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', 'e1')?.['nome'], 'Olive Oil');

  await pedido(a, () => { a.store.remover('empresas', 'e1'); });
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', 'e1'), null);
});

test('transação desfeita não envia nada; confirmada envia tudo de uma vez', async () => {
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const escritas: Escrita[] = [];
  await Replica.noPedido(escritas, async () => {
    assert.throws(() => a.store.transacao(() => {
      a.store.inserir('empresas', empresa('e2', 'Vai desaparecer'));
      throw new Error('falha simulada');
    }));
  });
  assert.equal(escritas.length, 0);
  await Replica.noPedido(escritas, async () => {
    a.store.transacao(() => {
      a.store.inserir('empresas', empresa('e3', 'Um'));
      a.store.inserir('empresas', empresa('e4', 'Dois'));
    });
  });
  assert.equal(escritas.length, 2);
  await a.replica.empurrar(escritas);
  assert.equal(Number(remoto.db.prepare('SELECT COUNT(*) n FROM empresas').get()?.n ?? 0), 2);
});

test('duplicado recusado pelo remoto: o pedido falha e a cópia local é refeita (nunca fica o duplicado)', async () => {
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const b = await instancia(remoto);
  await pedido(a, () => { a.store.inserir('empresas', empresa('e5', 'Mesma Empresa')); });
  // b ainda não puxou: a base local dele aceita, mas o Turso recusa o nome repetido.
  await assert.rejects(pedido(b, () => { b.store.inserir('empresas', empresa('e6', 'mesma empresa')); }));
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', 'e6'), null);
  assert.equal(b.store.obter('empresas', 'e5')?.['nome'], 'Mesma Empresa');
  assert.equal(Number(remoto.db.prepare('SELECT COUNT(*) n FROM empresas').get()?.n ?? 0), 1);
});

test('SQL direto (sem id) também é enviado e a outra instância relê a tabela', async () => {
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const b = await instancia(remoto);
  await pedido(a, () => { a.store.inserir('empresas', empresa('e7', 'Antes')); });
  await pedido(a, () => { a.store.db.prepare('UPDATE empresas SET nome = ? WHERE id = ?').run('Depois', 'e7'); });
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', 'e7')?.['nome'], 'Depois');
});

test('pedidos em simultâneo não misturam as escritas', async () => {
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const e1: Escrita[] = [];
  const e2: Escrita[] = [];
  await Promise.all([
    Replica.noPedido(e1, async () => { await Promise.resolve(); a.store.inserir('empresas', empresa('p1', 'P1')); }),
    Replica.noPedido(e2, async () => { a.store.inserir('empresas', empresa('p2', 'P2')); await Promise.resolve(); }),
  ]);
  assert.deepEqual(e1.map((e) => e.id), ['p1']);
  assert.deepEqual(e2.map((e) => e.id), ['p2']);
});

test('serviços completos: criar pelo núcleo (registo + auditoria + histórico) chega à outra instância', async () => {
  const { montarServicos } = await import('../src/nucleo/servidor/contexto.ts');
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const b = await instancia(remoto);
  const cfg = { ...config, adminEmail: 'admin@teste.ao', versao: 'teste', cookieSeguro: false, blobToken: '', adminSenhaInicial: '' };
  const sa = montarServicos({ config: cfg, store: a.store });
  await a.replica.empurrar([]); // primeiro administrador criado no arranque
  const admin = { id: 'u-admin', nome: 'Admin', papel: 'admin', ativo: true, empresa_id: null };
  let id = '';
  await pedido(a, () => { id = sa.registros.criar(admin, 'empresas', { nome: 'Kero' }).id; });
  await b.replica.puxar();
  assert.equal(b.store.obter('empresas', id)?.['nome'], 'Kero');
  assert.equal(b.store.contar('auditoria'), a.store.contar('auditoria'));
  assert.equal(b.store.todos('usuarios').length, 1);
});

test('a instância que gravou na auditoria (imutável) recebe as próprias linhas de volta sem erro', async () => {
  const { montarServicos } = await import('../src/nucleo/servidor/contexto.ts');
  const remoto = remotoEmMemoria();
  const a = await instancia(remoto);
  const cfg = { ...config, adminEmail: 'admin@teste.ao', versao: 'teste', cookieSeguro: false, blobToken: '', adminSenhaInicial: '' };
  const sa = montarServicos({ config: cfg, store: a.store });
  await a.replica.empurrar([]);
  const admin = { id: 'u-admin', nome: 'Admin', papel: 'admin', ativo: true, empresa_id: null };
  await pedido(a, () => { sa.registros.criar(admin, 'empresas', { nome: 'Kero' }); });
  const antes = a.store.contar('auditoria');
  assert.ok(antes > 0);
  await a.replica.puxar(); // antes da correção: "A auditoria é imutável." (apagar + reinserir a própria linha)
  assert.equal(a.store.contar('auditoria'), antes);
});
