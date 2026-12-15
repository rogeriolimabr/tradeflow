// T37e — regras puras do ecrã de Pedidos de confirmação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPedidos, pedidoEmAberto, resumoDePedidos } from '../src/modulos/campo/pedidos-confirmacao-ecra.ts';

test('pedidos: pendentes por prioridade e antiguidade, decididos no fim', () => {
  const o = ordenarPedidos([
    { id: '1', titulo: 'a', status: 'APROVADO', criado_em: '2026-12-15' },
    { id: '2', titulo: 'b', status: 'PENDENTE', prioridade: 'NORMAL', criado_em: '2026-12-10' },
    { id: '3', titulo: 'c', status: 'PENDENTE', prioridade: 'URGENTE', criado_em: '2026-12-14' },
    { id: '4', titulo: 'd', status: 'PENDENTE', prioridade: 'NORMAL', criado_em: '2026-12-09' },
    { id: '5', titulo: 'e', status: 'REPROVADO', criado_em: '2026-12-12' },
  ]);
  assert.deepEqual(o.map((p) => p.id), ['3', '4', '2', '1', '5']);
});

test('pedidos: pendente e em análise estão em aberto', () => {
  assert.equal(pedidoEmAberto({ status: 'PENDENTE' }), true);
  assert.equal(pedidoEmAberto({ status: 'EM_ANALISE' }), true);
  assert.equal(pedidoEmAberto({ status: 'APROVADO' }), false);
  assert.equal(pedidoEmAberto({ status: 'REPROVADO' }), false);
});

test('pedidos: resumo conta urgentes só entre os por decidir', () => {
  assert.deepEqual(resumoDePedidos([
    { id: '1', titulo: 'a', status: 'PENDENTE', prioridade: 'URGENTE' },
    { id: '2', titulo: 'b', status: 'APROVADO', prioridade: 'URGENTE' },
    { id: '3', titulo: 'c', status: 'REPROVADO' },
    { id: '4', titulo: 'd', status: 'PENDENTE' },
  ]), { porDecidir: 2, urgentes: 1, aprovados: 1, recusados: 1 });
});
