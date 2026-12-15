// T47i — regras puras do ecrã de Reconhecimentos entre colegas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarReconhecimentos, resumoDeReconhecimentos } from '../src/modulos/campo/reconhecimentos-ecra.ts';

const dados = [
  { id: '1', de_colaborador_id: 'a', para_colaborador_id: 'b', dia: '2026-12-14', data_hora: '2026-12-14T10:00:00Z' },
  { id: '2', de_colaborador_id: 'b', para_colaborador_id: 'a', dia: '2026-12-15', data_hora: '2026-12-15T09:00:00Z' },
  { id: '3', de_colaborador_id: 'c', para_colaborador_id: 'a', dia: '2026-12-15', data_hora: '2026-12-15T11:00:00Z' },
];

test('reconhecimentos: mais recentes primeiro', () => {
  assert.deepEqual(ordenarReconhecimentos(dados).map((r) => r.id), ['3', '2', '1']);
});

test('reconhecimentos: resumo da pessoa ligada', () => {
  assert.deepEqual(resumoDeReconhecimentos(dados, 'a', '2026-12-15'), { total: 3, hoje: 2, dados: 1, recebidos: 2 });
});

test('reconhecimentos: sem ficha ligada só há totais', () => {
  assert.deepEqual(resumoDeReconhecimentos(dados, null, '2026-12-15'), { total: 3, hoje: 2, dados: 0, recebidos: 0 });
});
