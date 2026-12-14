// T59 — regras puras do ecrã de Marketing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { publicacoesPorAprovar, resumirCampanhas, totaisAtivas, type CampanhaEcra } from '../src/modulos/crm/marketing-ecra.ts';

const infs = [{ id: 'i1', nome: 'Ana', fee_acordado: 50000 }, { id: 'i2', nome: 'Rui', fee_acordado: 30000 }, { id: 'i3', nome: 'Velho', fee_acordado: 9, arquivado: true }];
const camps: CampanhaEcra[] = [
  { id: 'c1', nome: 'Natal', status: 'ATIVA', orcamento_previsto: 200000, orcamento_executado: 50000, influencer_ids: 'i1, i2,i3,i9,i1' },
  { id: 'c2', nome: 'Rascunho', status: 'RASCUNHO', orcamento_previsto: 0, orcamento_executado: 10 },
  { id: 'c3', nome: 'Arquivada', status: 'ATIVA', orcamento_previsto: 1, orcamento_executado: 1, arquivado: true },
];
const pubs = [
  { id: 'p1', campanha_id: 'c1', status: 'PUBLICADA', aprovada: true },
  { id: 'p2', campanha_id: 'c1', status: 'PLANEADA', aprovada: false },
  { id: 'p3', campanha_id: 'c1', status: 'CANCELADA', aprovada: false },
  { id: 'p4', campanha_id: 'c1', status: 'PLANEADA', aprovada: false, arquivado: true },
];

test('resumo: influenciadores sem repetir nem arquivados, fee somado, publicações sem canceladas/arquivadas', () => {
  const [a] = resumirCampanhas(camps, infs, pubs);
  assert.equal(resumirCampanhas(camps, infs, pubs).length, 2);
  assert.deepEqual(a!.influencers, ['Ana', 'Rui']);
  assert.equal(a!.feeTotal, 80000);
  assert.deepEqual([a!.publicacoes, a!.publicadas, a!.aprovadas, a!.porAprovar], [2, 1, 1, 1]);
  assert.equal(a!.executadoPercent, 25);
});

test('sem previsto a % é 0 e nunca passa de 100', () => {
  const [sem, cheia] = resumirCampanhas([{ id: 'x', nome: 'X', status: 'ATIVA', orcamento_previsto: 0, orcamento_executado: 5 }, { id: 'y', nome: 'Y', status: 'ATIVA', orcamento_previsto: 100, orcamento_executado: 900 }], infs, []);
  assert.equal(sem!.executadoPercent, 0);
  assert.equal(cheia!.executadoPercent, 100);
});

test('totais só das campanhas ativas', () => {
  const t = totaisAtivas(resumirCampanhas(camps, infs, pubs));
  assert.deepEqual(t, { campanhas: 1, previsto: 200000, executado: 50000, porAprovar: 1 });
});

test('por aprovar: só não aprovadas, não canceladas, não arquivadas e de campanha viva', () => {
  const lista = publicacoesPorAprovar(camps, [...pubs, { id: 'p5', campanha_id: 'c3', status: 'PLANEADA', aprovada: false, canal: 'X' }, { id: 'p6', campanha_id: 'c1', status: 'PLANEADA', aprovada: false, canal: ' Instagram ' }]);
  assert.deepEqual(lista, [{ id: 'p2', campanha: 'Natal', canal: 'Sem canal' }, { id: 'p6', campanha: 'Natal', canal: 'Instagram' }]);
});
