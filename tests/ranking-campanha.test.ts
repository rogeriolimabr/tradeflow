// T40j — ranking MAIS_ATIVO lido do servidor (réplica de calcularRankingPeriodo): só a campanha certa, só a própria empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { rankingDaCampanha, ErroRanking } from '../src/modulos/organizacao/ranking-campanha.ts';

function cenario() {
  const t = ambiente();
  t.store.db.exec('PRAGMA foreign_keys = OFF'); // fichas e vendas de teste sem loja/visita reais
  const camp = t.registros.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'Mais ativo', tipo: 'MAIS_ATIVO', cliente_id: t.emp1.id, data_inicio: '2026-12-01', data_fim: '2026-12-07' });
  const ativo = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR', status: 'ATIVO' });
  const inativo = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bruno Inativo', funcao: 'PROMOTOR', status: 'INATIVO' });
  const base = { empresa_id: t.emp1.id, criado_em: '2026-12-02T08:00:00Z', atualizado_em: '2026-12-02T08:00:00Z', arquivado: 0, versao: 1 };
  const ficha = (colaborador_id: string, data: string, extra = {}) =>
    t.store.inserir('checks_diarios', { ...base, visita_id: `v-${colaborador_id}-${data}`, data, colaborador_id, status_geral: 'CONCLUIDO', hora_chegada: '08:00', ...extra });
  const ler = (u = t.gestor1) => rankingDaCampanha(t, u, camp.id);
  return { ...t, camp, ativo, inativo, base, ficha, ler };
}

test('trava: o ranking soma visitas, check-ins e vendas do período só de colaboradores ativos', () => {
  const t = cenario();
  try {
    t.ficha(t.ativo.id, '2026-12-02'); t.ficha(t.ativo.id, '2026-12-03'); t.ficha(t.inativo.id, '2026-12-02');
    t.ficha(t.ativo.id, '2026-12-20'); // fora do período
    t.store.inserir('vendas', { ...t.base, data: '2026-12-03', loja_id: 'l1', produto_nome: 'Óleo', quantidade: 1, preco_unitario_kz: 5000, valor_total_kz: 5000, colaborador_id: t.ativo.id });
    const r = t.ler();
    assert.equal(r.length, 1);
    assert.deepEqual([r[0]?.user_id, r[0]?.visitas, r[0]?.checkins, r[0]?.vendas_kz, r[0]?.posicao], [t.ativo.id, 2, 2, 5000, 1]);
  } finally { t.fechar(); }
});

test('trava: só campanhas MAIS_ATIVO, da própria empresa e para quem pode ler', () => {
  const t = cenario();
  try {
    const video = t.registros.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'Vídeo', tipo: 'VIDEO_DICA_OURO', cliente_id: t.emp1.id, data_inicio: '2026-12-01', data_fim: '2026-12-07' });
    assert.throws(() => rankingDaCampanha(t, t.gestor1, video.id), (e: Error) => e instanceof ErroRanking && e.status === 422);
    assert.throws(() => rankingDaCampanha(t, t.gestor1, 'inexistente'), (e: Error) => e instanceof ErroRanking && e.status === 404);
    assert.throws(() => t.ler({ id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id }), (e: Error) => e instanceof ErroRanking && e.status === 404);
    assert.deepEqual(t.ler(t.promotor1), []); // promotor lê campanhas; sem atividade, ranking vazio
  } finally { t.fechar(); }
});

test('T40k: serviço organizacao.ranking devolve as linhas e traduz erros em HTTP', () => {
  const t = cenario();
  try {
    t.ficha(t.ativo.id, '2026-12-02');
    const org = t.organizacao;
    assert.equal(org.ranking(t.gestor1, { campanha_id: t.camp.id }).linhas[0]?.user_id, t.ativo.id);
    assert.throws(() => org.ranking(t.gestor1, {}), (e: Error & { status?: number }) => e.status === 422);
    assert.throws(() => org.ranking(t.gestor1, { campanha_id: 'x' }), (e: Error & { status?: number }) => e.status === 404);
  } finally { t.fechar(); }
});
