// Regras puras do ecrã de Vendas diárias da loja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarVendas, resumoDeVendas } from '../src/modulos/campo/vendas-ecra.ts';

test('vendas: por rever primeiro, dia mais recente à frente; resumo conta por rever, fora do catálogo e valor', () => {
  const v = [
    { id: '1', data: '2026-12-10', estado_validacao: 'REVISTA', produto_id: 'p1', valor_total_kz: 1000 },
    { id: '2', data: '2026-12-01', estado_validacao: 'DECLARADA', produto_id: '', valor_total_kz: 250.5 },
    { id: '3', data: '2026-12-05', estado_validacao: 'DECLARADA', produto_id: 'p2', valor_total_kz: null },
  ];
  assert.deepEqual(ordenarVendas(v).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeVendas(v), { total: 3, porRever: 2, foraCatalogo: 1, valorKz: 1250.5 });
  assert.deepEqual(resumoDeVendas([]), { total: 0, porRever: 0, foraCatalogo: 0, valorKz: 0 });
});
