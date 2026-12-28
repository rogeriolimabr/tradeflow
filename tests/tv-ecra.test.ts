// T51 — regras puras do ecrã da TV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorCanal, anunciosParaMostrar, conteudosVisiveis, resumoCurtidas, type ConteudoTvEcra } from '../src/modulos/campo/tv-ecra.ts';

const c = (id: string, o: Partial<ConteudoTvEcra> = {}): ConteudoTvEcra => ({ id, titulo: id, categoria: 'EPISODIO', canal: 'Cowbell', ...o });

test('anúncios: inativos e fora do período saem; destaque primeiro, depois a ordem', () => {
  const base = { titulo: 't', mensagem: 'm', tipo: 'info' };
  const r = anunciosParaMostrar([
    { id: 'b', ...base, ordem: 2 }, { id: 'a', ...base, ordem: 1 }, { id: 'd', ...base, ordem: 9, destaque: true },
    { id: 'x', ...base, ativo: false }, { id: 'f', ...base, exibe_de: '2026-12-16' }, { id: 'p', ...base, exibe_ate: '2026-12-14' }, { id: 'h', ...base, exibe_de: '2026-12-15', exibe_ate: '2026-12-15', ordem: 5 },
  ], '2026-12-15');
  assert.deepEqual(r.map((x) => x.id), ['d', 'a', 'b', 'h']);
});

test('conteúdos: pendente de aprovação e inativo nunca passam', () => {
  const r = conteudosVisiveis([c('a', { ordem: 2 }), c('p', { pendente_aprovacao: true }), c('i', { ativo: false }), c('b', { ordem: 1 }), c('d', { destaque: true, ordem: 9 })]);
  assert.deepEqual(r.map((x) => x.id), ['d', 'b', 'a']);
});

test('canais: nomes iguais sem maiúsculas/acentos juntam-se; sem canal vai para Institucional (que passa primeiro)', () => {
  const g = agruparPorCanal([c('1', { canal: 'Promoção' }), c('2', { canal: 'promocao' }), c('3', { canal: null, categoria: 'INSTITUCIONAL' }), c('4', { canal: '  ' })]);
  assert.deepEqual(g.map((x) => [x.canal, x.itens.map((i) => i.id)]), [['Institucional', ['3', '4']], ['Promoção', ['1', '2']]]);
});

test('curtidas: conta por conteúdo e sabe se a pessoa já curtiu', () => {
  const l = [{ conteudo_id: 'a', user_id: 'u1' }, { conteudo_id: 'a', user_id: 'u2' }, { conteudo_id: 'b', user_id: 'u1' }];
  assert.deepEqual(resumoCurtidas(l, 'a', 'u1', true), { total: 2, curtiu: true });
  assert.deepEqual(resumoCurtidas(l, 'a', 'u3', true), { total: 2, curtiu: false });
  assert.deepEqual(resumoCurtidas(l, 'a', null, true), { total: 2, curtiu: false });
});

test('curtidas: quem não vê a equipa não recebe um total (o servidor só lista as suas) — #353', () => {
  const l = [{ conteudo_id: 'a', user_id: 'u1' }];
  assert.deepEqual(resumoCurtidas(l, 'a', 'u1'), { total: null, curtiu: true });
});
