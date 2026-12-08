// Vínculo ação por loja + data (réplica de vinculoAcao.ts do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { derivarAcaoPorLojaData, motivoSemAcao, type AcaoParaVinculo } from '../src/modulos/campo/vinculo-acao.ts';

const base = { id: 'a1', nome: 'Ação 1', status: 'ATIVA', empresa_id: 'e1', lojas_nomes: ['Kero'], data_inicio: '2026-12-01', data_fim: '2026-12-31' };
const pedido = (acoes: readonly AcaoParaVinculo[], extra = {}) => ({ acoes, lojaNome: 'Kero', empresaId: 'e1', data: '2026-12-08', ...extra });

test('deriva a ação ativa da loja no período (inclusive nos limites)', () => {
  assert.deepEqual(derivarAcaoPorLojaData(pedido([base])), { acao_id: 'a1', acao_nome: 'Ação 1' });
  assert.equal(derivarAcaoPorLojaData(pedido([base], { data: '2026-12-01' }))?.acao_id, 'a1');
  assert.equal(derivarAcaoPorLojaData(pedido([base], { data: '2026-12-31' }))?.acao_id, 'a1');
});

test('sem ação: estado inativo, fora do período, outra loja, outra empresa ou dados em falta', () => {
  assert.equal(derivarAcaoPorLojaData(pedido([{ ...base, status: 'ENCERRADA' }])), null);
  assert.equal(derivarAcaoPorLojaData(pedido([base], { data: '2026-11-30' })), null);
  assert.equal(derivarAcaoPorLojaData(pedido([base], { data: '2027-01-01' })), null);
  assert.equal(derivarAcaoPorLojaData(pedido([base], { lojaNome: 'Outra' })), null);
  assert.equal(derivarAcaoPorLojaData(pedido([base], { empresaId: 'e2' })), null);
  assert.equal(derivarAcaoPorLojaData(pedido([base], { data: '' })), null);
  assert.equal(derivarAcaoPorLojaData(pedido([])), null);
});

test('empresa via cliente_id; várias ações: fica a primeira (a mais recente)', () => {
  const { empresa_id: _semEmpresa, ...resto } = base;
  const porCliente = { ...resto, id: 'a2', cliente_id: 'e1' };
  assert.equal(derivarAcaoPorLojaData(pedido([porCliente, base]))?.acao_id, 'a2');
});

test('motivo legível de ficar sem ação', () => {
  assert.match(motivoSemAcao(pedido([])), /Nenhuma ação cadastrada/);
  assert.match(motivoSemAcao(pedido([base], { lojaNome: 'X' })), /inclui a loja "X"/);
  assert.match(motivoSemAcao(pedido([base], { data: '2027-02-01' })), /nenhuma ativa na data/);
  assert.match(motivoSemAcao(pedido([{ ...base, status: 'ENCERRADA' }])), /nenhuma com status/);
});
