// T51h — regras puras dos ecrãs de ativação da visibilidade, catálogo de materiais e execuções de roteiro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDaAtivacao, ordenarAtivacoes, resumoDeAtivacoes } from '../src/modulos/campo/ativacao-vis-ecra.ts';
import { ordenarMateriais, resumoDeMateriais } from '../src/modulos/campo/catalogo-materiais-ecra.ts';
import { ordenarExecucoes, resumoDeExecucoes } from '../src/modulos/campo/execucoes-roteiro-ecra.ts';

test('ativação: ativas primeiro, mudança mais recente à frente', () => {
  const a = [{ id: '1', ativo: false, desativado_em: '2026-12-01' }, { id: '2', ativo: true, produtos_stock_ativo: true, ativado_em: '2026-11-01' }, { id: '3', ativo: true, ativado_em: '2026-12-02' }];
  assert.deepEqual(ordenarAtivacoes(a).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeAtivacoes(a), { total: 3, ativas: 2, comPainelStock: 1 });
  assert.equal(estadoDaAtivacao(a[0]!), 'DESLIGADA');
});

test('catálogo: ativos primeiro, por categoria e nome sem acentos; custo só dos ativos', () => {
  const m = [{ id: '1', nome: 'Zebra', categoria: 'Cartazes', ativo: false, custo_unitario_kz: 50 }, { id: '2', nome: 'Árvore', categoria: 'Displays', custo_unitario_kz: 100 }, { id: '3', nome: 'Bandeira', categoria: 'Cartazes', custo_unitario_kz: 20 }];
  assert.deepEqual(ordenarMateriais(m).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeMateriais(m), { total: 3, ativos: 2, inativos: 1, custoTotalKz: 120 });
});

test('execuções de roteiro: por concluir primeiro; resumo de pontos só dos concluídos', () => {
  const x = [{ id: '1', concluido: true, concluido_em: '2026-12-01', pontos_ganhos: 5 }, { id: '2', concluido: false, iniciado_em: '2026-12-03' }, { id: '3', concluido: true, concluido_em: '2026-12-05', pontos_ganhos: 3, corrigido: true }];
  assert.deepEqual(ordenarExecucoes(x).map((e) => e.id), ['2', '3', '1']);
  assert.deepEqual(resumoDeExecucoes(x), { total: 3, concluidas: 2, porConcluir: 1, corrigidas: 1, pontos: 8 });
});
