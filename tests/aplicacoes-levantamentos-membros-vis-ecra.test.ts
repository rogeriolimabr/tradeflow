// T38k — regras puras dos ecrãs de Aplicações, Levantamentos e Membros da visibilidade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarAplicacoesVis, resumoDeAplicacoesVis } from '../src/modulos/campo/aplicacoes-vis-ecra.ts';
import { ordenarLevantamentosVis, resumoDeLevantamentosVis } from '../src/modulos/campo/levantamentos-vis-ecra.ts';
import { ordenarMembrosVis, resumoDeMembrosVis } from '../src/modulos/campo/membros-vis-ecra.ts';

test('aplicações: mais recente primeiro; resumo soma unidades e conta sem foto depois', () => {
  const l = [
    { id: '1', quantidade: 2, foto_depois: 'f', data_hora: '2026-12-10T10:00' },
    { id: '2', quantidade: 3, foto_depois: null, data_hora: '2026-12-12T10:00' },
    { id: '3', quantidade: null, data_hora: '2026-12-11T10:00' },
  ];
  assert.deepEqual(ordenarAplicacoesVis(l).map((x) => x.id), ['2', '3', '1']);
  assert.deepEqual(resumoDeAplicacoesVis(l), { total: 3, unidades: 5, semFotoDepois: 2 });
});

test('levantamentos: ruptura primeiro, depois o mais recente; resumo conta ruptura e preços', () => {
  const l = [
    { id: '1', em_ruptura: false, preco_observado: 500, data_hora: '2026-12-12' },
    { id: '2', em_ruptura: true, preco_observado: null, data_hora: '2026-12-01' },
    { id: '3', em_ruptura: false, preco_observado: 0, data_hora: '2026-12-13' },
  ];
  assert.deepEqual(ordenarLevantamentosVis(l).map((x) => x.id), ['2', '3', '1']);
  assert.deepEqual(resumoDeLevantamentosVis(l), { total: 3, emRuptura: 1, comPreco: 1 });
});

test('membros: ativos primeiro, concedido mais recente à frente; resumo conta revogados', () => {
  const l = [
    { id: '1', ativo: false, concedido_em: '2026-12-13' },
    { id: '2', ativo: true, concedido_em: '2026-12-01' },
    { id: '3', ativo: true, concedido_em: '2026-12-05' },
  ];
  assert.deepEqual(ordenarMembrosVis(l).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeMembrosVis(l), { total: 3, ativos: 2, revogados: 1 });
});
