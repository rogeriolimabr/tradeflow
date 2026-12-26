// Regras puras dos ecrãs de Resumo das visitas e de Itens de stock da visita.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarVisitasLoja, resumoDeVisitasLoja } from '../src/modulos/campo/visitas-loja-ecra.ts';
import { ordenarItensEstoque, resumoDeItensEstoque } from '../src/modulos/campo/estoque-loja-itens-ecra.ts';

test('visitas: concluídas por validar primeiro, depois enviadas e validadas; resumo conta por validar, relatório incompleto e rutura', () => {
  const v = [
    { id: '1', status: 'VALIDADO', data: '2026-12-20', relatorio_completo: true, itens_em_rutura: 0 },
    { id: '2', status: 'ENVIADO', data: '2026-12-22', relatorio_completo: false, itens_em_rutura: 2 },
    { id: '3', status: 'CONCLUIDO', data: '2026-12-21', relatorio_completo: true, itens_em_rutura: 0 },
    { id: '4', status: 'CONCLUIDO', data: '2026-12-23', relatorio_completo: true, itens_em_rutura: 1 },
  ];
  assert.deepEqual(ordenarVisitasLoja(v).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDeVisitasLoja(v), { total: 4, porValidar: 2, relatorioIncompleto: 1, comRutura: 2 });
  assert.deepEqual(resumoDeVisitasLoja([]), { total: 0, porValidar: 0, relatorioIncompleto: 0, comRutura: 0 });
});

test('itens de stock: rutura primeiro, depois o dia mais recente e a menor cobertura; resumo conta rutura e PVP acima da referência', () => {
  const i = [
    { id: '1', rutura: false, data: '2026-12-22', dias_cobertura: 9, pvp_praticado: 100, pvp_referencia: 100 },
    { id: '2', rutura: false, data: '2026-12-22', dias_cobertura: 2, pvp_praticado: 120, pvp_referencia: 100 },
    { id: '3', rutura: true, data: '2026-12-20', dias_cobertura: 0, pvp_praticado: 0, pvp_referencia: 0 },
    { id: '4', rutura: false, data: '2026-12-22', pvp_praticado: 50, pvp_referencia: 0 },
  ];
  assert.deepEqual(ordenarItensEstoque(i).map((x) => x.id), ['3', '2', '1', '4']);
  assert.deepEqual(resumoDeItensEstoque(i), { total: 4, emRutura: 1, acimaDoPvp: 1 });
});
