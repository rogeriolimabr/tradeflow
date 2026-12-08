// Dossiê executivo (ApresentacaoPromotor.jsx): um teste por regra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularDossie, tomConformidade, pontosAMelhorar, podeGerarApresentacao, type DadosDossie } from '../src/modulos/organizacao/dossie-executivo.ts';

const base: DadosDossie = { lojas: [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }, { id: 'l4' }], checks: [], ocorrencias: [], vendas: [], colaboradores: [] };

test('sem dados tudo é zero (sem dividir por zero)', () => {
  const d = calcularDossie({ ...base, lojas: [] });
  assert.equal(d.indiceConformidade, 0);
  assert.equal(d.pctRupturasSanadas, 0);
  assert.equal(d.pctPresenca, 0);
  assert.equal(d.tempoMedioHoras, 0);
});

test('lojas cobertas contam lojas distintas (loja_id ou nome) e dão a conformidade', () => {
  const d = calcularDossie({ ...base, checks: [{ loja_id: 'l1' }, { loja_id: 'l1' }, { loja: 'Loja B' }] });
  assert.equal(d.lojasCobertas, 2);
  assert.equal(d.indiceConformidade, 50);
});

test('rupturas: só tipo RUPTURA; sanadas = ENCERRADA; tempo médio com uma casa', () => {
  const d = calcularDossie({
    ...base,
    ocorrencias: [
      { tipo: 'RUPTURA', status: 'ENCERRADA', created_date: '2026-12-01T00:00:00Z', data_resolucao: '2026-12-01T03:00:00Z' },
      { tipo: 'RUPTURA', status: 'ENCERRADA', created_date: '2026-12-01T00:00:00Z', data_resolucao: '2026-12-01T04:00:00Z' },
      { tipo: 'RUPTURA', status: 'ABERTA' },
      { tipo: 'OUTRA', status: 'ENCERRADA' },
    ],
  });
  assert.equal(d.rupturasSanadas, 2);
  assert.equal(d.pctRupturasSanadas, 67);
  assert.equal(d.tempoMedioHoras, 3.5);
});

test('top rupturas: só em aberto, por prioridade, no máximo 5', () => {
  const abertas = ['BAIXA', 'CRITICA', 'MEDIA', 'ALTA', 'BAIXA', 'MEDIA', 'CRITICA'].map((prioridade, i) => ({ tipo: 'RUPTURA', status: 'ABERTA', prioridade, titulo: `r${i}` }));
  const d = calcularDossie({ ...base, ocorrencias: [...abertas, { tipo: 'RUPTURA', status: 'ENCERRADA', prioridade: 'CRITICA' }] });
  assert.equal(d.topRupturas.length, 5);
  assert.deepEqual(d.topRupturas.map((o) => o.prioridade), ['CRITICA', 'CRITICA', 'ALTA', 'MEDIA', 'MEDIA']);
});

test('vendas somam valor_total ignorando o que não é número; presença = checks com GPS', () => {
  const d = calcularDossie({
    ...base,
    vendas: [{ valor_total: 1000 }, { valor_total: '2500' }, { valor_total: null }, { valor_total: 'x' }],
    checks: [{ geo_lat: 1, geo_lng: 2 }, { geo_lat: 0, geo_lng: 0 }, { geo_lat: null, geo_lng: 3 }, {}],
  });
  assert.equal(d.vendasTotal, 3500);
  assert.equal(d.pctPresenca, 50);
});

test('promotores ativos: só função PROMOTOR com estado ATIVO', () => {
  const d = calcularDossie({ ...base, colaboradores: [{ funcao: 'PROMOTOR', status: 'ATIVO' }, { funcao: 'PROMOTOR', status: 'INATIVO' }, { funcao: 'SUPERVISOR', status: 'ATIVO' }] });
  assert.equal(d.totalPromotores, 1);
});

test('cor da conformidade, pontos a melhorar e quem gera', () => {
  assert.equal(tomConformidade(80), 'verde');
  assert.equal(tomConformidade(79), 'ambar');
  assert.equal(tomConformidade(49), 'vermelho');
  assert.deepEqual(pontosAMelhorar(' a |b||  | c'), ['a', 'b', 'c']);
  assert.deepEqual(pontosAMelhorar(undefined), []);
  assert.equal(podeGerarApresentacao('admin'), true);
  assert.equal(podeGerarApresentacao('coordenador'), true);
  assert.equal(podeGerarApresentacao('supervisor'), false);
});
