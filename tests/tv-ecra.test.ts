// T51 — regras puras do ecrã da TV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorCanal, anunciosParaMostrar, chaveDiaDaPessoa, conteudosVisiveis, diasRevertidos, listaCompleta, paginarDiariosDoMes, melhorDoMesParaTv, resumoCurtidas, type ConteudoTvEcra } from '../src/modulos/campo/tv-ecra.ts';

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

test('melhor do mês: só diários FINALIZADOS do mês, ação como loja; quem não vê a equipa não recebe o card', () => {
  const d = [
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_nome: 'Loja A', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 10 },
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_nome: 'Loja A', data: '2026-12-03', status: 'FINALIZADO', pontos_ganhos: 5 },
    { colaborador_id: 'p2', colaborador_nome: 'Rui', acao_nome: 'Loja B', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 12 },
    { colaborador_id: 'p2', colaborador_nome: 'Rui', acao_nome: 'Loja B', data: '2026-12-04', status: 'RASCUNHO', pontos_ganhos: 99 },
    { colaborador_id: 'p2', colaborador_nome: 'Rui', acao_nome: 'Loja B', data: '2026-11-30', status: 'FINALIZADO', pontos_ganhos: 99 },
  ];
  const r = melhorDoMesParaTv(d, '2026-12-28', true, new Set(['p1', 'p2']));
  assert.deepEqual(r?.podio.map((x) => [x.nome, x.pontos, x.dias, x.loja]), [['Ana', 15, 2, 'Loja A'], ['Rui', 12, 1, 'Loja B']]);
  assert.equal(melhorDoMesParaTv([], '2026-12-28', true, new Set())?.sem_dados, true);
  assert.equal(melhorDoMesParaTv(d, '2026-12-28', false, new Set(['p1'])), null);
});

test('melhor do mês: só pessoas ativas (inativas e arquivadas ficam fora) e o dia com check-out revertido é descontado', () => {
  const d = [
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_nome: 'Loja A', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 10 },
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_nome: 'Loja A', data: '2026-12-03', status: 'FINALIZADO', pontos_ganhos: 7 },
    { colaborador_id: 'p2', colaborador_nome: 'Rui', acao_nome: 'Loja B', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 50 },
  ];
  const r = melhorDoMesParaTv(d, '2026-12-28', true, new Set(['p1']), new Set([chaveDiaDaPessoa('p1', '2026-12-03')]));
  assert.deepEqual(r?.podio.map((x) => [x.nome, x.pontos, x.dias]), [['Ana', 10, 1]]);
  assert.equal(melhorDoMesParaTv(d, '2026-12-28', true, new Set())?.sem_dados, true);
});

test('melhor do mês: check-out revertido só tira o dia enquanto não houver novo check-out; listas cortadas não servem', () => {
  const r = diasRevertidos([
    { colaborador_id: 'p1', acao_id: 'a1', data: '2026-12-02', checkout_revertido: true, checkout_em: null },
    { colaborador_id: 'p1', acao_id: 'a1', data: '2026-12-03', checkout_revertido: true, checkout_em: '2026-12-03T18:00:00Z' },
  ]);
  assert.deepEqual([...r], [chaveDiaDaPessoa('p1', '2026-12-02', 'a1')]);
  assert.deepEqual([listaCompleta(5, 5), listaCompleta(201, 200), listaCompleta(undefined, 3)], [true, false, true]);
});

test('diários do mês: pagina até sair do mês e marca a lista incompleta se o limite de páginas acabar', async () => {
  const dia = (n: number, data: string) => Array.from({ length: n }, () => ({ colaborador_id: 'p1', data, status: 'FINALIZADO' }));
  const paginas = [dia(2, '2026-12-10'), dia(2, '2026-12-01'), dia(2, '2026-11-20'), dia(2, '2026-11-10')];
  const pedidas: number[] = [];
  const r = await paginarDiariosDoMes('2026-12', async (p) => { pedidas.push(p); return { itens: paginas[p - 1] ?? [], total: 8 }; }, 2);
  assert.deepEqual(pedidas, [1, 2, 3]);
  assert.equal(r.itens.length, 6);
  assert.equal(listaCompleta(r.total, r.itens.length), true);
  const cortada = await paginarDiariosDoMes('2026-12', async () => ({ itens: dia(2, '2026-12-10'), total: 50 }), 2, 3);
  assert.equal(cortada.itens.length, 6);
  assert.equal(listaCompleta(cortada.total, cortada.itens.length), false);
});

test('melhor do mês: a reversão numa ação não tira o diário de outra ação no mesmo dia', () => {
  const d = [
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_id: 'a1', acao_nome: 'Loja A', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 10 },
    { colaborador_id: 'p1', colaborador_nome: 'Ana', acao_id: 'a2', acao_nome: 'Loja B', data: '2026-12-02', status: 'FINALIZADO', pontos_ganhos: 6 },
  ];
  const rev = diasRevertidos([{ colaborador_id: 'p1', acao_id: 'a1', data: '2026-12-02', checkout_revertido: true }]);
  assert.deepEqual(melhorDoMesParaTv(d, '2026-12-28', true, new Set(['p1']), rev)?.podio.map((x) => [x.pontos, x.loja]), [[6, 'Loja B']]);
});

test('diários do mês: total múltiplo da página não repete a última página', async () => {
  const pg = Array.from({ length: 2 }, () => ({ colaborador_id: 'p1', data: '2026-12-10', status: 'FINALIZADO' }));
  const pedidas: number[] = [];
  const r = await paginarDiariosDoMes('2026-12', async (p) => { pedidas.push(p); return { itens: pg, total: 4 }; }, 2); // o servidor repete a última página
  assert.deepEqual(pedidas, [1, 2]);
  assert.equal(r.itens.length, 4);
});
