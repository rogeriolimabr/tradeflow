// Regras puras dos ecrãs de atribuições a confirmar, passos do roteiro e equipa das ações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarAtribuicoes, resumoDeAtribuicoes } from '../src/modulos/campo/atribuicoes-ecra.ts';
import { ordenarPassos, passosPorAcao, resumoDePassos } from '../src/modulos/campo/passos-roteiro-ecra.ts';
import { equipaPorAcao, resumoDeEquipaAcoes } from '../src/modulos/campo/equipa-acoes-ecra.ts';

test('atribuições: pendentes primeiro (loja não listada à frente, mais antiga primeiro); decididas por data desc.', () => {
  const a = [
    { id: '1', status: 'CONFIRMADA', data: '2026-12-10' },
    { id: '2', status: 'PENDENTE', data: '2026-12-09' },
    { id: '3', status: 'PENDENTE', data: '2026-12-11', loja_nao_listada: true },
    { id: '4', status: 'CORRIGIDA', data: '2026-12-12' },
    { id: '5', data: '2026-12-08' },
  ];
  assert.deepEqual(ordenarAtribuicoes(a).map((x) => x.id), ['3', '5', '2', '4', '1']);
  assert.deepEqual(resumoDeAtribuicoes(a), { total: 5, porConfirmar: 3, lojasNaoListadas: 1, confirmadas: 1, corrigidas: 1 });
});

test('passos do roteiro: por fase e ordem; agrupados por ação com pontos somados', () => {
  const p = [
    { id: '1', acao_id: 'A', fase: 'depois', ordem: 1, titulo: 'Foto final', pontos: 5, evidencia_obrigatoria: true },
    { id: '2', acao_id: 'A', fase: 'antes', ordem: 2, titulo: 'Montar', pontos: 10, obrigatorio: true },
    { id: '3', acao_id: 'A', fase: 'antes', ordem: 1, titulo: 'Chegar', pontos: -3 },
    { id: '4', acao_id: 'B', titulo: 'Único', pontos: 2 },
  ];
  assert.deepEqual(ordenarPassos(p).map((x) => x.id), ['3', '2', '4', '1']);
  const g = passosPorAcao(p, (id) => (id === 'A' ? 'Ação A' : null));
  assert.deepEqual(g.map((x) => [x.nome, x.itens.length, x.pontos]), [['Ação A', 3, 15], ['B', 1, 2]]);
  assert.deepEqual(resumoDePassos(p), { total: 4, acoes: 2, obrigatorios: 1, comEvidencia: 1, pontos: 17 });
});

test('equipa das ações: ação de maior custo primeiro; resumo soma o custo previsto', () => {
  const m = [
    { id: '1', acao_id: 'A', funcao: 'PROMOTOR', custo_total_previsto: 1000 },
    { id: '2', acao_id: 'B', funcao: 'SUPERVISOR', custo_total_previsto: 5000 },
    { id: '3', acao_id: 'A', funcao: 'MOTORISTA', custo_total_previsto: 500 },
  ];
  const g = equipaPorAcao(m);
  assert.deepEqual(g.map((x) => [x.nome, x.custo]), [['B', 5000], ['A', 1500]]);
  assert.deepEqual(g[1]!.itens.map((x) => x.id), ['3', '1']);
  assert.deepEqual(resumoDeEquipaAcoes(m), { membros: 3, acoes: 2, custoPrevisto: 6500 });
});
