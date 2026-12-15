// T17i+T38i — regras puras dos ecrãs de Materiais da ação, Pedidos de material e Visitas de visibilidade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarMateriais, resumoDeMateriais, ordenarPedidosMaterial, resumoDePedidosMaterial } from '../src/modulos/campo/materiais-ecra.ts';
import { ordenarVisitasVis, resumoDeVisitasVis } from '../src/modulos/campo/visitas-vis-ecra.ts';

test('materiais: por tratar primeiro, entrega mais próxima à frente; resumo conta custo e faltas', () => {
  const m = [
    { id: '1', item: 'Banner', status: 'DISTRIBUIDO', custo_total: 100, qtd_necessaria: 2, qtd_disponivel: 0 },
    { id: '2', item: 'Mesa', status: 'POR_ENCOMENDAR', custo_total: 500, qtd_necessaria: 3, qtd_disponivel: 1, data_entrega_prevista: '2026-12-20' },
    { id: '3', item: 'Cadeira', status: 'POR_ENCOMENDAR', custo_total: 50, qtd_necessaria: 2, qtd_disponivel: 2, data_entrega_prevista: '2026-12-18' },
    { id: '4', item: 'Avental', status: 'RECEBIDO', custo_total: null, qtd_necessaria: 1, qtd_disponivel: 0 },
  ];
  assert.deepEqual(ordenarMateriais(m).map((x) => x.id), ['3', '2', '4', '1']);
  assert.deepEqual(resumoDeMateriais(m), { custoTotal: 650, itens: 4, emFalta: 2 });
});

test('pedidos de material: pendentes primeiro (o mais antigo à frente), depois aprovados e o resto mais recentes', () => {
  const p = [
    { id: '1', status: 'ATENDIDO', data: '2026-12-01' },
    { id: '2', status: 'PENDENTE', data: '2026-12-05' },
    { id: '3', status: 'PENDENTE', data: '2026-12-03' },
    { id: '4', status: 'APROVADO', data: '2026-12-02' },
    { id: '5', status: 'REJEITADO', data: '2026-12-04' },
  ];
  assert.deepEqual(ordenarPedidosMaterial(p).map((x) => x.id), ['3', '2', '4', '5', '1']);
  assert.deepEqual(resumoDePedidosMaterial(p), { pendentes: 2, aprovados: 1, atendidos: 1, rejeitados: 1 });
});

test('visitas de visibilidade: dia recente primeiro, sem check-out à frente, resumo de avisos', () => {
  const v = [
    { id: '1', data: '2026-12-14', status: 'CHECKOUT_FEITO', checkin_em: '2026-12-14T09:00', checkout_em: '2026-12-14T10:00' },
    { id: '2', data: '2026-12-15', status: 'CHECKOUT_FEITO', checkin_em: '2026-12-15T08:00', checkout_em: '2026-12-15T09:00' },
    { id: '3', data: '2026-12-15', status: 'FORA_DO_RAIO', checkin_em: '2026-12-15T10:00', fora_do_raio: true },
    { id: '4', data: '2026-12-15', status: 'CANCELADA', checkin_em: '2026-12-15T11:00' },
    { id: '5', data: '2026-12-14', status: 'SEM_REFERENCIA_GPS', checkin_em: '2026-12-14T11:00', loja_sem_referencia: true },
  ];
  assert.deepEqual(ordenarVisitasVis(v).map((x) => x.id), ['3', '4', '2', '5', '1']);
  assert.deepEqual(resumoDeVisitasVis(v), { semCheckout: 2, foraDoRaio: 1, semReferencia: 1, total: 5 });
});
