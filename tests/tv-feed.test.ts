// T51j — regras puras do feed da TV (tvTradeFlowFeed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { alertasPresencaTv, insightsLetreiroTv, ordenarConteudosTv, podioMelhorDoMes, rankingCupoesDiario } from '../src/modulos/campo/tv-feed.ts';
import { conteudosVisiveis } from '../src/modulos/campo/tv-ecra.ts';

test('ordem: melhor do mês, institucional, abertura, destaque, categoria, ordem', () => {
  const l = [
    { id: 'doc', categoria: 'DOCUMENTO' }, { id: 'epi2', categoria: 'EPISODIO', ordem: 2 }, { id: 'epi1', categoria: 'EPISODIO', ordem: 1 },
    { id: 'abe', categoria: 'ABERTURA' }, { id: 'ins', categoria: 'INSTITUCIONAL' }, { id: 'des', categoria: 'DOCUMENTO', destaque: true },
    { id: 'mel', categoria: 'MELHOR_NOVEMBRO' }, { id: 'mot', categoria: 'MOTIVACAO' }, { id: 'xx', categoria: 'OUTRA' },
  ];
  const r = ordenarConteudosTv(l);
  assert.deepEqual(r.map((x) => x.id), ['mel', 'ins', 'abe', 'des', 'epi1', 'epi2', 'doc', 'mot', 'xx']);
  assert.equal(l[0]?.id, 'doc', 'não altera a lista original');
});

test('o ecrã da TV segue a sequência do feed e continua a esconder pendentes e inativos', () => {
  const r = conteudosVisiveis([
    { id: 'e', titulo: 'e', categoria: 'EPISODIO' }, { id: 'i', titulo: 'i', categoria: 'INSTITUCIONAL' },
    { id: 'p', titulo: 'p', categoria: 'ABERTURA', pendente_aprovacao: true }, { id: 'x', titulo: 'x', categoria: 'ABERTURA', ativo: false },
  ]);
  assert.deepEqual(r.map((x) => x.id), ['i', 'e']);
});

test('ranking de cupões: soma por promotora, anuladas e sem nome não contam, limite e posições', () => {
  const r = rankingCupoesDiario([
    { promotora_nome: 'Ana', loja_nome: 'L1', qtd_vouchers: 2 }, { promotora_nome: 'Bia', loja_nome: 'L2', qtd_vouchers: 5 },
    { promotora_nome: 'Ana', loja_nome: 'L1', qtd_vouchers: 4 }, { promotora_nome: 'Ana', qtd_vouchers: 9, anulado: true },
    { promotora_nome: ' ', qtd_vouchers: 3 }, { promotora_nome: 'Cai', qtd_vouchers: -2 },
  ]);
  assert.equal(r.total, 11);
  assert.deepEqual(r.ranking.map((x) => [x.posicao, x.nome, x.cupoes, x.compras]), [[1, 'Ana', 6, 2], [2, 'Bia', 5, 1], [3, 'Cai', 0, 1]]);
  assert.equal(rankingCupoesDiario(Array.from({ length: 15 }, (_, i) => ({ promotora_nome: `P${i}`, qtd_vouchers: 1 }))).ranking.length, 10);
});

test('alertas de presença: sem check-in e sem check-out (saída antecipada não conta)', () => {
  const r = alertasPresencaTv(['Ana', 'Bia', 'Cai'], [
    { pessoa: 'ana', entrou: true, saiu: false }, { pessoa: 'Dani', entrou: true, saiu: false, estado: 'SAIDA_ANTECIPADA' }, { pessoa: 'Eva', entrou: true, saiu: true },
  ]);
  assert.deepEqual(r.semCheckin, ['Bia', 'Cai']);
  assert.deepEqual(r.semCheckout, ['ana']);
});

test('letreiro: só frases com dados, singular/plural, nomes cortados a 3 e aviso sem dados', () => {
  const vazio = { lojasRuptura: 0, lojasConcorrencia: 0, vendasUnidades: 0, abordagens: 0, clientesNovos: 0, cuponsTotal: 0, semCheckin: [], semCheckout: [] };
  assert.deepEqual(insightsLetreiroTv(vazio), ['Sem dados de campo hoje — aguardando visitas']);
  const r = insightsLetreiroTv({ ...vazio, cuponsTotal: 7, lojasRuptura: 1, lojasConcorrencia: 2, vendasUnidades: 4, semCheckin: ['A', 'B', 'C', 'D'], semCheckout: ['E'] });
  assert.deepEqual(r, ['7 cupões entregues no total hoje', '1 loja com ruptura', 'Concorrência em 2 lojas', '4 vendas hoje', '⚠ 4 promotoras sem check-in: A, B, C…', '⏳ 1 promotora sem check-out: E']);
});

test('podioMelhorDoMes: soma por pessoa no mês, ignora revertidos e inativos, junta nomes iguais, top 3', () => {
  const reg = [
    { colaborador_id: 'a', colaborador_nome: 'Ana  Silva', ponto: 'Loja 1', data: '2026-11-02', pontos_ganhos: 10 },
    { colaborador_id: 'a2', colaborador_nome: 'ana silva', ponto: 'Loja 2', data: '2026-11-03', pontos_ganhos: 15 },
    { colaborador_id: 'a', colaborador_nome: 'Ana Silva', ponto: 'Loja 2', data: '2026-11-04', pontos_ganhos: 5 },
    { colaborador_id: 'b', colaborador_nome: 'Bia', ponto: 'Loja 3', data: '2026-11-05', pontos_ganhos: 20 },
    { colaborador_id: 'b', colaborador_nome: 'Bia', data: '2026-11-06', pontos_ganhos: 99, checkout_revertido: true },
    { colaborador_id: 'c', colaborador_nome: 'Carlos', data: '2026-11-07', pontos_ganhos: 50 },
    { colaborador_id: 'd', colaborador_nome: 'Dina', data: '2026-10-30', pontos_ganhos: 70 },
    { colaborador_id: 'e', colaborador_nome: 'Eva', data: '2026-11-08', pontos_ganhos: 1 },
    { colaborador_id: 'f', colaborador_nome: 'Fim', data: '2026-11-09', pontos_ganhos: 2 },
    { colaborador_id: 'g', colaborador_nome: '', data: '2026-11-09', pontos_ganhos: 500 },
  ];
  const r = podioMelhorDoMes(reg, '2026-11', new Set(['c']));
  assert.deepEqual(r.podio.map((p) => [p.nome, p.pontos, p.dias, p.loja]), [['Ana Silva', 30, 3, 'Loja 2'], ['Bia', 20, 1, 'Loja 3'], ['Fim', 2, 1, '']]);
  assert.equal(r.sem_dados, false);
  assert.deepEqual(podioMelhorDoMes([], '2026-11'), { podio: [], sem_dados: true });
});
