// Números de esquema (db/esquema/NNN_nome.sql): a ordem de aplicação é a do nome COMPLETO do ficheiro (sort),
// e o registo (esquema_versoes) guarda o nome inteiro, por isso dois ficheiros com o mesmo prefixo são seguros
// mas ambíguos (issues #233, #214). Os prefixos repetidos que já existem ficam congelados aqui (não se renumera
// o que já foi aplicado); um prefixo novo repetido faz o teste falhar: reservar o próximo número livre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'db', 'esquema');
const arquivos = fs.readdirSync(dir).filter((f: string) => /^\d{3}_.+\.sql$/.test(f)).sort();

// Prefixos que já tinham mais de um ficheiro em 2026-12-15. Não acrescentar nada a esta lista.
const REPETIDOS_CONGELADOS = new Set([
  '160', '210', '230', '305', '315', '320', '330', '340', '375', '395', '400', '410', '415', '425', '465', '470', '475',
  '485', '495', '520', '555', '560', '565', '570', '595', '600', '605', '610', '620', '625', '630', '635', '640', '650',
  '660', '670', '700',
]);

function porPrefixo() {
  const mapa = new Map<string, string[]>();
  for (const f of arquivos) mapa.set(f.slice(0, 3), [...(mapa.get(f.slice(0, 3)) ?? []), f]);
  return mapa;
}

test('todos os ficheiros de db/esquema seguem NNN_nome.sql', () => {
  const todos = fs.readdirSync(dir).filter((f: string) => f.endsWith('.sql'));
  assert.deepEqual(todos.filter((f: string) => !/^\d{3}_[a-z0-9_]+\.sql$/.test(f)), []);
});

test('nenhum prefixo novo de esquema é repetido (reservar o próximo número livre)', () => {
  const novos = [...porPrefixo()].filter(([p, fs_]: [string, string[]]) => fs_.length > 1 && !REPETIDOS_CONGELADOS.has(p)).map(([p, fs_]: [string, string[]]) => `${p}: ${fs_.join(', ')}`);
  assert.deepEqual(novos, [], `Prefixo repetido em db/esquema. Use o próximo número livre (${String(Math.max(...arquivos.map((f) => Number(f.slice(0, 3)))) + 5).padStart(3, '0')}_…).`);
});

test('a lista congelada só tem prefixos que ainda estão repetidos', () => {
  const mapa = porPrefixo();
  const sobras = [...REPETIDOS_CONGELADOS].filter((p) => (mapa.get(p)?.length ?? 0) < 2);
  assert.deepEqual(sobras, [], 'Tirar da lista congelada o prefixo que já não se repete.');
});

test('a ordem de aplicação é determinista (nome completo) e sem nomes repetidos', () => {
  assert.equal(new Set(arquivos).size, arquivos.length);
  assert.deepEqual(arquivos, [...arquivos].sort());
});
