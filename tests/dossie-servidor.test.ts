// T40l — dossiê executivo lido do servidor: só gestão, só a própria empresa, só o período.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

test('trava: o dossiê soma checks, ocorrências e vendas do período da própria empresa', () => {
  const t = ambiente();
  try {
    t.store.db.exec('PRAGMA foreign_keys = OFF');
    const base = { empresa_id: t.emp1.id, criado_em: '2026-12-02T08:00:00Z', atualizado_em: '2026-12-02T08:00:00Z', arquivado: 0, versao: 1 };
    t.store.inserir('lojas', { ...base, nome: 'Loja A', status: 'ATIVA' });
    const l = t.store.todos('lojas').find((x) => x.empresa_id === t.emp1.id);
    t.store.inserir('checks_diarios', { ...base, visita_id: 'v1', data: '2026-12-02', colaborador_id: 'c1', loja_id: l?.id, status_geral: 'CONCLUIDO' });
    t.store.inserir('checks_diarios', { ...base, visita_id: 'v2', data: '2026-12-30', colaborador_id: 'c1', loja_id: l?.id, status_geral: 'CONCLUIDO' });
    t.store.inserir('vendas', { ...base, data: '2026-12-03', loja_id: 'l1', produto_nome: 'Óleo', quantidade: 1, preco_unitario_kz: 5000, valor_total_kz: 5000, colaborador_id: 'c1' });
    t.store.inserir('ocorrencias', { ...base, titulo: 'Ruptura', tipo: 'RUPTURA', prioridade: 'ALTA', status: 'ABERTA', data_ocorrencia: '2026-12-02' });
    const q = { data_inicio: '2026-12-01', data_fim: '2026-12-07' };
    const d = t.organizacao.dossie(t.gestor1, q);
    assert.deepEqual([d.totalLojas, d.lojasCobertas, d.indiceConformidade, d.vendasTotal, d.topRupturas.length], [1, 1, 100, 5000, 1]);
    assert.throws(() => t.organizacao.dossie(t.promotor1, q), (e: Error & { status?: number }) => e.status === 403);
    assert.throws(() => t.organizacao.dossie(t.gestor1, { data_inicio: 'x', data_fim: 'y' }), (e: Error & { status?: number }) => e.status === 422);
    const outra = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.equal(t.organizacao.dossie(outra, q).totalLojas, 0); // vê só a sua empresa (vazia)
    assert.equal(t.organizacao.dossie(t.admin, { ...q, empresa_id: t.emp1.id }).totalLojas, 1);
  } finally { t.fechar(); }
});
