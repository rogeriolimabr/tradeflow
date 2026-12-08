// Ranking MAIS_ATIVO (réplica de rankingMaisAtivo.ts): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emFolga, pontosMaisAtivo, rankingMaisAtivo, type AtividadeColaborador } from '../src/modulos/organizacao/ranking-mais-ativo.ts';

const base = (user_id: string, extra: Partial<AtividadeColaborador> = {}): AtividadeColaborador =>
  ({ user_id, visitas: 0, checkins: 0, fotos: 0, ponto_extra: 0, ocorrencias_foto: 0, vendas_kz: 0, dias_ponto: 0, posts: 0, erros: 0, ...extra });

test('pontos: pesos do Base44, vendas 1 pt por 1000 Kz (para baixo), erros descontam 10', () => {
  assert.equal(pontosMaisAtivo(base('a', { visitas: 2, checkins: 2, fotos: 3, ponto_extra: 1, ocorrencias_foto: 1, posts: 2, vendas_kz: 2999, erros: 1 })), 10 + 10 + 6 + 10 + 10 + 6 + 2 - 10);
});

test('assiduidade: 13 de 26 dias = 10 pts; máximo 20 mesmo com mais dias', () => {
  assert.equal(pontosMaisAtivo(base('a', { dias_ponto: 13 })), 10);
  assert.equal(pontosMaisAtivo(base('a', { dias_ponto: 40 })), 20);
});

test('ranking: ordena por total e desempata por visitas, vendas e dias de ponto', () => {
  const r = rankingMaisAtivo([
    base('c', { checkins: 2 }),                      // 10 pts, 0 visitas
    base('b', { visitas: 2 }),                       // 10 pts, 2 visitas
    base('a', { fotos: 10 }),                        // 20 pts
    base('d', { checkins: 1, vendas_kz: 5000 }),     // 10 pts, 0 visitas, vendas 5000
  ]);
  assert.deepEqual(r.map((l) => l.user_id), ['a', 'b', 'd', 'c']);
  assert.deepEqual(r.map((l) => l.posicao), [1, 2, 3, 4]);
});

test('valores negativos ou inválidos não somam nem descontam a mais', () => {
  assert.equal(pontosMaisAtivo(base('a', { visitas: -3, fotos: Number.NaN })), 0);
});

test('folga: dia de folga semanal ou coletiva não conta; data inválida conta', () => {
  assert.equal(emFolga('2026-12-06', [], [0]), true);   // domingo, folga coletiva
  assert.equal(emFolga('2026-12-08', [2], []), true);   // terça, folga do colaborador
  assert.equal(emFolga('2026-12-08', [1], [0]), false);
  assert.equal(emFolga('lixo', [0, 1, 2], [0]), false);
});

import { atividadePorColaborador } from '../src/modulos/organizacao/ranking-mais-ativo.ts';

test('recolha: só elegíveis; visita, check-in e fotos reais; folga não conta', () => {
  const r = atividadePorColaborador({
    elegiveis: ['p1', 'p2'], folgaColetiva: [0], folgaSemanal: { p2: [2] },
    checks: [
      { data: '2026-12-07', status_geral: 'CONCLUIDO', hora_chegada: '08:00', autores: ['p1', 'p1', 'admin'], fotos: ['a.jpg', 'offline:x', null] },
      { data: '2026-12-06', status_geral: 'CONCLUIDO', hora_chegada: '08:00', autores: ['p1'], fotos: ['b.jpg'] }, // domingo coletivo
      { data: '2026-12-08', status_geral: 'ABERTO', autores: ['p2'], fotos: ['c.jpg'] },                          // terça de p2
    ],
  });
  assert.deepEqual(r.map((a) => a.user_id), ['p1']);
  assert.equal(r[0]?.visitas, 2); assert.equal(r[0]?.checkins, 2); assert.equal(r[0]?.fotos, 2); // autor repetido conta duas vezes, como no Base44
});

test('recolha: vendas somam, presenças são dias distintos fora de folga, posts só aprovados, ocorrência só com foto', () => {
  const r = atividadePorColaborador({
    elegiveis: ['p1'], folgaColetiva: [0],
    vendas: [{ user_id: 'p1', valor_total: 1500 }, { user_id: 'x', valor_total: 9 }, { user_id: 'p1', valor_total: -5 }],
    presencas: [{ user_id: 'p1', data: '2026-12-07' }, { user_id: 'p1', data: '2026-12-07' }, { user_id: 'p1', data: '2026-12-06' }],
    ocorrencias: [{ user_id: 'p1', foto_url: 'f' }, { user_id: 'p1', foto_url: null }],
    posts: [{ autor_id: 'p1', moderacao_status: 'APROVADO' }, { autor_id: 'p1', moderacao_status: 'PENDENTE' }],
    erros: [{ user_id: 'p1' }, { user_id: 'outro' }], pontos_extra: { p1: 2, outro: 5 },
  });
  assert.deepEqual(r[0], { user_id: 'p1', visitas: 0, checkins: 0, fotos: 0, ponto_extra: 2, ocorrencias_foto: 1, vendas_kz: 1500, dias_ponto: 1, posts: 1, erros: 1 });
});
