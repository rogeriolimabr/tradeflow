// Armazenamento SQLite: esquema alinhado com os módulos, transações, histórico e migração do JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ambiente, erroDe } from './ajuda.js';
import { RECURSOS, COLECOES } from '../src/nucleo/registro.ts';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { migrarJsonSeNecessario } from '../src/nucleo/servidor/migrar-json.ts';

test('cada campo declarado nos módulos tem coluna na base (sem desvio entre código e esquema)', () => {
  const a = ambiente();
  for (const nome of COLECOES) {
    const cols = new Set(a.store.db.prepare(`PRAGMA table_info(${nome})`).all().map((c) => c.name));
    assert.ok(cols.size, `tabela ${nome} existe`);
    for (const c of RECURSOS[nome]?.campos ?? []) assert.ok(cols.has(c.nome), `${nome}.${c.nome} tem coluna`);
  }
  a.fechar();
});

test('gravação é atómica: erro no meio desfaz tudo (registro, auditoria, histórico, memória)', () => {
  const a = ambiente();
  const antes = { lojas: a.store.contar('lojas'), aud: a.store.contar('auditoria') };
  assert.throws(() => a.store.transacao(() => {
    a.registros.criar(a.gestor1, 'lojas', { nome: 'Vai desaparecer' });
    throw new Error('falha simulada');
  }), /falha simulada/);
  assert.equal(a.store.contar('lojas'), antes.lojas);
  assert.equal(a.store.contar('auditoria'), antes.aud);
  assert.equal(a.registros.listar(a.gestor1, 'lojas', { q: 'desaparecer' }).total, 0);
  a.fechar();
});

test('cada gravação deixa uma versão no histórico e a auditoria é imutável', () => {
  const a = ambiente();
  const l = a.registros.criar(a.gestor1, 'lojas', { nome: 'Loja H' });
  a.registros.atualizar(a.gestor1, 'lojas', l.id, { rede: 'Kero' });
  const versoes = a.store.db.prepare('SELECT versao, dados FROM historico_registros WHERE registro_id = ? ORDER BY versao').all(l.id);
  assert.deepEqual(versoes.map((v) => v.versao), [1, 2]);
  assert.equal(JSON.parse(versoes[1].dados).rede, 'Kero');
  assert.throws(() => a.store.db.exec('DELETE FROM auditoria'), /imutável/);
  assert.equal(a.store.pagina('auditoria', { filtros: { registro_id: l.id } }).total, 2);
  a.fechar();
});

test('senha nunca entra no histórico de versões', () => {
  const a = ambiente();
  const u = a.registros.criar(a.gestor1, 'usuarios', { nome: 'Zé', email: 'ze@x.ao', papel: 'promotor' });
  const dados = a.store.db.prepare('SELECT dados FROM historico_registros WHERE registro_id = ?').get(u.id).dados;
  assert.ok(!dados.includes('senha_hash'));
  a.fechar();
});

test('esquema já aplicado não pode ser alterado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-esq-'));
  const raiz = path.join(dir, 'raiz');
  fs.cpSync(path.join(process.cwd(), 'db'), path.join(raiz, 'db'), { recursive: true });
  const config = { raiz, dadosDir: path.join(dir, 'dados') };
  criarArmazenamento(config).fechar();
  fs.appendFileSync(path.join(raiz, 'db', 'esquema', '020_pdv.sql'), '\n-- alteração indevida\n');
  assert.throws(() => criarArmazenamento(config), /foi alterado depois de aplicado/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('migração dos ficheiros JSON antigos: copia, migra e não perde nada', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-mig-'));
  const agora = new Date().toISOString();
  const base = { versao: 1, arquivado: false, criado_em: agora, atualizado_em: agora };
  fs.writeFileSync(path.join(dir, 'empresas.json'), JSON.stringify([{ id: 'E1', nome: 'Antiga', ...base }]));
  fs.writeFileSync(path.join(dir, 'equipes.json'), JSON.stringify([{ id: 'Q1', empresa_id: 'E1', nome: 'Eq', supervisor_id: 'C1', ativo: true, ...base }]));
  fs.writeFileSync(path.join(dir, 'colaboradores.json'), JSON.stringify([{ id: 'C1', empresa_id: 'E1', nome: 'Sup', funcao: 'SUPERVISOR', status: 'ATIVO', equipe_id: 'Q1', sem_smartphone: false, ...base }]));
  fs.writeFileSync(path.join(dir, 'auditoria.json'), JSON.stringify([{ id: 'A1', em: agora, recurso: 'empresas', registro_id: 'E1', acao: 'criar', usuario_nome: 'x' }]));
  const config = { raiz: process.cwd(), dadosDir: dir };
  const store = criarArmazenamento(config);
  const r = migrarJsonSeNecessario(store, config);
  assert.deepEqual(r.relatorio, { empresas: 1, equipes: 1, colaboradores: 1, auditoria: 1 });
  assert.equal(store.obter('colaboradores', 'C1').sem_smartphone, false);
  assert.equal(store.pagina('auditoria', { filtros: { id: 'A1' } }).itens[0].modulo, 'organizacao');
  assert.ok(fs.existsSync(path.join(r.copia, 'empresas.json')));
  assert.ok(!fs.existsSync(path.join(dir, 'empresas.json')));
  assert.equal(migrarJsonSeNecessario(store, config), null, 'não corre duas vezes');
  store.fechar();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a base recusa dados inválidos mesmo que o código falhe (rede de segurança)', () => {
  const a = ambiente();
  const e = erroDe(() => a.store.inserir('lojas', { empresa_id: a.emp1.id, nome: 'X', latitude: 200, versao: 1, arquivado: false, criado_em: 'x', atualizado_em: 'x' }));
  assert.match(e.message, /CHECK/);
  assert.match(erroDe(() => a.store.inserir('lojas', { empresa_id: 'nao-existe', nome: 'Y', versao: 1, arquivado: false, criado_em: 'x', atualizado_em: 'x' })).message, /FOREIGN KEY/);
  assert.match(erroDe(() => a.store.inserir('lojas', { campo_inventado: 1 })).message, /não existe na tabela/);
  a.fechar();
});
