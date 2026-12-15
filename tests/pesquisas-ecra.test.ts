// T16g — regras puras do ecrã do painel de pesquisas do repositor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lojasDoDia, resumoPainel, type PesquisaBruta } from '../src/modulos/campo/pesquisas-ecra.ts';

const p = (id: string, o: Partial<PesquisaBruta> = {}): PesquisaBruta => ({ id, data: '2026-12-10', colaborador_id: 'c1', ...o });
const nomes = { c1: 'Ana', c2: 'Rui' };

test('lojas do dia: nomes do JSON; lixo e formas erradas dão lista vazia', () => {
  assert.deepEqual(lojasDoDia('[{"loja_id":"1","loja_nome":"Kero"},{"loja_nome":""},3]'), ['Kero']);
  assert.deepEqual(lojasDoDia('lixo'), []);
  assert.deepEqual(lojasDoDia('{"a":1}'), []);
  assert.deepEqual(lojasDoDia(null), []);
});

test('painel: datas inclusivas, pessoa exata, totais, por pessoa e mais recentes primeiro', () => {
  const lista = [p('a', { data: '2026-12-09', ruptura_total_qtd: 2 }), p('b', { data: '2026-12-11', colaborador_id: 'c2', escolha_manual: true }), p('c', { data: '2026-12-10' }), p('d', { data: '2026-12-12' })];
  const r = resumoPainel(lista, { de: '2026-12-09', ate: '2026-12-11' }, nomes);
  assert.deepEqual(r.linhas.map((x) => x.id), ['b', 'c', 'a']);
  assert.equal(r.total, 3); assert.equal(r.comRuptura, 1); assert.equal(r.escolhaManual, 1);
  assert.deepEqual(r.porPessoa, [{ pessoa: 'Ana', total: 2 }, { pessoa: 'Rui', total: 1 }]);
  assert.deepEqual(resumoPainel(lista, { pessoa: 'c2' }, nomes).linhas.map((x) => x.id), ['b']);
  assert.equal(resumoPainel(lista, { pessoa: 'zz' }, nomes).total, 0);
});

test('painel: pessoa desconhecida aparece como «—» e as linhas cortam nas 200 mas o total conta todas', () => {
  const muitas = Array.from({ length: 205 }, (_, i) => p(`x${i}`, { colaborador_id: 'zz' }));
  const r = resumoPainel(muitas, {}, nomes);
  assert.equal(r.total, 205); assert.equal(r.linhas.length, 200); assert.equal(r.linhas[0]?.pessoa, '—');
});
