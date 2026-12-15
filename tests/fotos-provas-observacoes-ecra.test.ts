// T44k — regras puras dos ecrãs de Fotos, Provas e Observações do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarFotos, resumoDeFotos } from '../src/modulos/campo/fotos-ecra.ts';
import { ordenarProvas, totaisPorProduto } from '../src/modulos/campo/provas-ecra.ts';
import { ordenarObservacoes, resumoDeObservacoes } from '../src/modulos/campo/observacoes-ecra.ts';

test('fotos: por classificar e falhadas primeiro, depois a mais recente', () => {
  const f = [
    { id: '1', estado: 'ENVIADA', data_local: '2026-12-10', hora_local: '10:00' },
    { id: '2', estado: 'POR_CLASSIFICAR', data_local: '2026-12-01', hora_local: '09:00' },
    { id: '3', estado: 'ENVIADA', data_local: '2026-12-11', hora_local: '08:00' },
    { id: '4', estado: 'FALHOU', data_local: '2026-12-12', hora_local: '07:00' },
  ];
  assert.deepEqual(ordenarFotos(f).map((x) => x.id), ['2', '4', '3', '1']);
  assert.deepEqual(resumoDeFotos(f), { porClassificar: 1, falhadas: 1, porEnviar: 0, enviadas: 2 });
});

test('provas: mais recentes primeiro e totais por produto (sem inventar quantidades)', () => {
  const p = [
    { id: '1', produto_nome: 'Sumo', quantidade: 3, data: '2026-12-01' },
    { id: '2', produto_nome: 'Água', quantidade: 5, data: '2026-12-02' },
    { id: '3', produto_nome: 'Sumo', quantidade: 4, data: '2026-12-02' },
    { id: '4', produto_nome: '', quantidade: Number.NaN, data: '2026-12-02' },
  ];
  assert.deepEqual(ordenarProvas(p).map((x) => x.id), ['4', '2', '3', '1']);
  assert.deepEqual(totaisPorProduto(p), [{ produto: 'Sumo', quantidade: 7, registos: 2 }, { produto: 'Água', quantidade: 5, registos: 1 }, { produto: 'Sem produto', quantidade: 0, registos: 1 }]);
});

test('observações: mais recentes primeiro e resumo por visibilidade ao cliente', () => {
  const o = [
    { id: '1', data: '2026-12-01', data_hora: '2026-12-01T09:00:00Z', visivel_cliente: true },
    { id: '2', data: '2026-12-02', data_hora: '2026-12-02T08:00:00Z', visivel_cliente: false },
    { id: '3', data: '2026-12-02', data_hora: '2026-12-02T10:00:00Z' },
  ];
  assert.deepEqual(ordenarObservacoes(o).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeObservacoes(o), { total: 3, visiveisAoCliente: 1, internas: 2 });
  assert.deepEqual(resumoDeObservacoes([]), { total: 0, visiveisAoCliente: 0, internas: 0 });
});
