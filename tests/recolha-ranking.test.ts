// Recolha do ranking MAIS_ATIVO (T40i): do período da campanha para a atividade de cada colaborador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dentroDoPeriodo, montarEntradaRanking } from '../src/modulos/organizacao/recolha-ranking.ts';
import { atividadePorColaborador } from '../src/modulos/organizacao/ranking-mais-ativo.ts';

const campanha = { data_inicio: '2026-12-01', data_fim: '2026-12-07' };
const colaboradores = [{ id: 'a', status: 'ATIVO' }, { id: 'b', status: 'INATIVO' }];

test('período inclui os dois extremos e recusa datas inválidas', () => {
  assert.equal(dentroDoPeriodo('2026-12-01', campanha), true);
  assert.equal(dentroDoPeriodo('2026-12-07T10:00:00Z', campanha), true);
  assert.equal(dentroDoPeriodo('2026-12-08', campanha), false);
  assert.equal(dentroDoPeriodo(null, campanha), false);
});

test('só colaboradores ativos são elegíveis (inativo não pontua)', () => {
  const e = montarEntradaRanking({ campanha, colaboradores, checks: [
    { data: '2026-12-02', colaborador_id: 'a', status_geral: 'CONCLUIDO', hora_chegada: '08:00' },
    { data: '2026-12-02', colaborador_id: 'b', status_geral: 'CONCLUIDO', hora_chegada: '08:00' },
  ] });
  assert.deepEqual(e.elegiveis, ['a']);
  const r = atividadePorColaborador(e);
  assert.deepEqual(r.map((x) => [x.user_id, x.visitas, x.checkins]), [['a', 1, 1]]);
});

test('checks fora do período ou arquivados não contam; fotos offline não contam', () => {
  const e = montarEntradaRanking({ campanha, colaboradores, checks: [
    { data: '2026-11-30', colaborador_id: 'a', status_geral: 'CONCLUIDO' },
    { data: '2026-12-03', colaborador_id: 'a', status_geral: 'CONCLUIDO', arquivado: true },
    { data: '2026-12-04', colaborador_id: 'a', status_geral: 'EM_CURSO', foto_prova: 'https://x/f.jpg', foto_fachada: 'offline:123' },
  ] });
  const [a] = atividadePorColaborador(e);
  assert.equal(a?.visitas, 0);
  assert.equal(a?.fotos, 1);
});

test('vendas: cancelada/anulada não conta e vale o valor líquido', () => {
  const e = montarEntradaRanking({ campanha, colaboradores, vendas: [
    { data: '2026-12-02', vendedor_id: 'a', valor_liquido: 5000, status: 'CONFIRMADA' },
    { data: '2026-12-02', vendedor_id: 'a', valor_liquido: 9000, status: 'CANCELADA' },
    { data: '2026-12-02', vendedor_id: 'a', valor_liquido: 9000, status: 'ANULADA' },
    { data: '2026-12-09', vendedor_id: 'a', valor_liquido: 9000, status: 'CONFIRMADA' },
  ] });
  assert.equal(atividadePorColaborador(e)[0]?.vendas_kz, 5000);
});

test('presenças: dias distintos, anulada não conta; ocorrência só com foto e no período', () => {
  const e = montarEntradaRanking({ campanha, colaboradores,
    presencas: [
      { data: '2026-12-02', colaborador_id: 'a', status: 'PRESENTE' },
      { data: '2026-12-02', colaborador_id: 'a', status: 'PRESENTE' },
      { data: '2026-12-03', colaborador_id: 'a', status: 'ANULADA' },
    ],
    ocorrencias: [
      { data_ocorrencia: '2026-12-02', colaborador_id: 'a', foto: 'https://x/o.jpg' },
      { data_ocorrencia: '2026-12-02', colaborador_id: 'a', foto: null },
      { data_ocorrencia: '2026-12-20', colaborador_id: 'a', foto: 'https://x/o2.jpg' },
    ] });
  const [a] = atividadePorColaborador(e);
  assert.equal(a?.dias_ponto, 1);
  assert.equal(a?.ocorrencias_foto, 1);
});
