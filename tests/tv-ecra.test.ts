// T51 — regras puras do ecrã da TV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorCanal, anunciosParaMostrar, conteudosVisiveis, eventosJaCobremOMes, melhorDoMes, resumoCurtidas, type ConteudoTvEcra } from '../src/modulos/campo/tv-ecra.ts';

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

test('melhor do mês: top 3 do mês com pontos > 0; quem não vê a equipa não tem pódio', () => {
  const e = (id: string, nome: string, pontos: number, data_hora: string) => ({ colaborador_id: id, pessoa_nome: nome, tipo: 'CHECKOUT', pontos, data_hora });
  const ev = [e('a', 'Ana', 30, '2026-12-02T10:00:00Z'), e('b', 'Bia', 50, '2026-12-03T10:00:00Z'), e('c', 'Carla', 10, '2026-12-04T10:00:00Z'), e('d', 'Dina', 5, '2026-12-05T10:00:00Z'), e('z', 'Zé', 0, '2026-12-05T10:00:00Z'), e('o', 'Outubro', 99, '2026-10-05T10:00:00Z')];
  const r = melhorDoMes(ev, '2026-12-28', true);
  assert.deepEqual(r.map((x) => [x.posicao, x.nome, x.pontos]), [[1, 'Bia', 50], [2, 'Ana', 30], [3, 'Carla', 10]]);
  assert.deepEqual(melhorDoMes(ev, '2026-12-28', false), []);
  assert.deepEqual(melhorDoMes([], '2026-12-28', true), []);
});

test('melhor do mês: inativos ficam de fora e cadastros com o mesmo nome somam-se', () => {
  const e = (id: string, nome: string, pontos: number, data_hora: string) => ({ colaborador_id: id, pessoa_nome: nome, tipo: 'CHECKOUT', pontos, data_hora });
  const ev = [e('a', 'Ana  Silva', 10, '2026-12-02T10:00:00Z'), e('a2', 'ana silva', 25, '2026-12-03T10:00:00Z'), e('b', 'Bia', 30, '2026-12-03T10:00:00Z'), e('i', 'Inativa', 90, '2026-12-03T10:00:00Z')];
  const r = melhorDoMes(ev, '2026-12-28', true, new Set(['i']));
  assert.deepEqual(r.map((x) => [x.posicao, x.nome, x.pontos]), [[1, 'ana silva', 35], [2, 'Bia', 30]]);
});

test('eventos do mês: continua a pedir páginas até o último evento ser de antes do mês ou não haver mais', () => {
  const ev = (d: string) => ({ colaborador_id: 'a', data_hora: d });
  assert.equal(eventosJaCobremOMes([ev('2026-12-20T10:00:00Z')], 500, '2026-12-28'), false);
  assert.equal(eventosJaCobremOMes([ev('2026-12-20T10:00:00Z'), ev('2026-11-30T10:00:00Z')], 500, '2026-12-28'), true);
  assert.equal(eventosJaCobremOMes([ev('2026-12-20T10:00:00Z')], 1, '2026-12-28'), true);
});

test('melhor do mês: sem todos os eventos do mês carregados não há pódio (evita vencedor errado)', () => {
  const ev = [{ colaborador_id: 'a', pessoa_nome: 'Ana', tipo: 'CHECKOUT', pontos: 10, data_hora: '2026-12-02T10:00:00Z' }];
  assert.equal(melhorDoMes(ev, '2026-12-28', true, new Set(), true).length, 1);
  assert.deepEqual(melhorDoMes(ev, '2026-12-28', true, new Set(), false), []);
});
