// T47k — regras puras dos ecrãs de Mecânicas de vouchers, Produtos da concorrência e SLA de prazos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarMecanicasVoucher, resumoDeMecanicasVoucher, textoLimite } from '../src/modulos/campo/mecanicas-voucher-ecra.ts';
import { filtrarProdutosConcorrentes, ordenarProdutosConcorrentes, resumoDeProdutosConcorrentes } from '../src/modulos/campo/produtos-concorrentes-ecra.ts';
import { ordenarRegrasSla, resumoDeRegrasSla, textoPrazoSla } from '../src/modulos/campo/sla-ecra.ts';

test('mecânicas de voucher: ativas primeiro; 0 é sem limite', () => {
  const m = [
    { id: '1', acao_nome: 'B', ativo: false },
    { id: '2', acao_nome: 'Z', ativo: true },
    { id: '3', acao_nome: 'A', ativo: 1 },
  ];
  assert.deepEqual(ordenarMecanicasVoucher(m).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeMecanicasVoucher(m), { total: 3, ativas: 2, inativas: 1 });
  assert.equal(textoLimite(0), 'sem limite');
  assert.equal(textoLimite(3), '3');
});

test('produtos da concorrência: por marca, sem marca no fim; pesquisa sem acentos; resumo', () => {
  const p = [
    { id: '1', nome: 'Sumo', marca: null, ean: '' },
    { id: '2', nome: 'Água', marca: 'Zeta', ean: '123' },
    { id: '3', nome: 'Café', marca: 'Alfa', ean: null, categoria: 'Bebidas' },
  ];
  assert.deepEqual(ordenarProdutosConcorrentes(p).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(filtrarProdutosConcorrentes(p, 'cafe').map((x) => x.id), ['3']);
  assert.deepEqual(filtrarProdutosConcorrentes(p, '123').map((x) => x.id), ['2']);
  assert.equal(filtrarProdutosConcorrentes(p, '  ').length, 3);
  assert.deepEqual(resumoDeProdutosConcorrentes(p), { total: 3, marcas: 2, semEan: 2 });
});

test('SLA: ativas e por tipo primeiro, depois prioridade e prazo; prazo em dias só se múltiplo de 24 h', () => {
  const r = [
    { id: '1', prioridade: 'ALTA', sla_horas: 24, ativo: true },
    { id: '2', categoria: 'LOJA', sla_horas: 72, ativo: true },
    { id: '3', prioridade: 'CRITICA', sla_horas: 4, ativo: true },
    { id: '4', prioridade: 'CRITICA', sla_horas: 2, ativo: false },
  ];
  assert.deepEqual(ordenarRegrasSla(r).map((x) => x.id), ['2', '3', '1', '4']);
  assert.deepEqual(resumoDeRegrasSla(r), { total: 4, ativas: 3, porTipo: 1, porPrioridade: 2 });
  assert.equal(textoPrazoSla(72), '3 d');
  assert.equal(textoPrazoSla(24), '24 h');
  assert.equal(textoPrazoSla(null), '—');
});
