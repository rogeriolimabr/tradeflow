// T45h+T49c+T47j — regras puras dos ecrãs de Reposições, Pedidos de acesso e Eventos de performance do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarReposicoes, resumoDeReposicoes } from '../src/modulos/campo/reposicoes-ecra.ts';
import { ordenarPedidosAcesso, resumoDePedidosAcesso } from '../src/modulos/campo/pedidos-acesso-ecra.ts';
import { ordenarEventosPerformance, pontosPorPessoa } from '../src/modulos/campo/eventos-performance-ecra.ts';

test('reposições: abertos primeiro (o mais antigo à frente), depois decididos mais recentes', () => {
  const r = [
    { id: '1', status: 'ATENDIDO', data: '2026-12-01' },
    { id: '2', status: 'ABERTO', data: '2026-12-05' },
    { id: '3', status: 'ABERTO', data: '2026-12-03' },
    { id: '4', status: 'CANCELADO', data: '2026-12-04' },
  ];
  assert.deepEqual(ordenarReposicoes(r).map((x) => x.id), ['3', '2', '4', '1']);
  assert.deepEqual(resumoDeReposicoes(r), { abertos: 2, atendidos: 1, cancelados: 1 });
});

test('pedidos de acesso: pendentes primeiro e alertas de acesso negado contados', () => {
  const p = [
    { id: '1', status: 'APROVADO', tipo: 'PEDIDO', criado_em: '2026-12-01T10:00:00Z' },
    { id: '2', status: 'PENDENTE', tipo: 'ALERTA_403', criado_em: '2026-12-05T10:00:00Z' },
    { id: '3', status: 'PENDENTE', tipo: 'PEDIDO', criado_em: '2026-12-02T10:00:00Z' },
    { id: '4', status: 'REJEITADO', tipo: 'PEDIDO', criado_em: '2026-12-03T10:00:00Z' },
  ];
  assert.deepEqual(ordenarPedidosAcesso(p).map((x) => x.id), ['3', '2', '4', '1']);
  assert.deepEqual(resumoDePedidosAcesso(p), { pendentes: 2, alertas: 1, tratados: 2 });
  assert.deepEqual(resumoDePedidosAcesso([]), { pendentes: 0, alertas: 0, tratados: 0 });
});

test('eventos de performance: mais recentes primeiro e pontos por pessoa (sem inventar pontos)', () => {
  const e = [
    { id: '1', pessoa_nome: 'Ana', pontos: 10, data_hora: '2026-12-01T09:00:00Z' },
    { id: '2', pessoa_nome: 'Rui', pontos: 15, data_hora: '2026-12-02T09:00:00Z' },
    { id: '3', pessoa_nome: 'Ana', pontos: -3, data_hora: '2026-12-03T09:00:00Z' },
    { id: '4', pessoa_nome: '', pontos: Number.NaN, data_hora: '2026-12-04T09:00:00Z' },
  ];
  assert.deepEqual(ordenarEventosPerformance(e).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(pontosPorPessoa(e), [{ pessoa: 'Rui', pontos: 15, eventos: 1 }, { pessoa: 'Ana', pontos: 7, eventos: 2 }, { pessoa: 'Sem nome', pontos: 0, eventos: 1 }]);
});
