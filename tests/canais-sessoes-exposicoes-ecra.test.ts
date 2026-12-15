// T51f — regras puras dos ecrãs de Canais da TV, Sessões da TV e Exposições de guias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarCanaisTv, resumoDeCanaisTv } from '../src/modulos/campo/canais-tv-ecra.ts';
import { ordenarSessoesTv, resumoDeSessoesTv, textoDuracaoTv } from '../src/modulos/campo/sessoes-tv-ecra.ts';
import { ordenarExposicoesGuia, totalPorItemGuia } from '../src/modulos/campo/exposicoes-guia-ecra.ts';

test('canais da TV: ativos primeiro, depois ordem e nome; resumo', () => {
  const c = [
    { id: '1', nome: 'Z', ordem: 0, ativo: false },
    { id: '2', nome: 'B', ordem: 2, ativo: true, institucional: true },
    { id: '3', nome: 'A', ordem: 2, ativo: 1 },
    { id: '4', nome: 'C', ordem: 1, ativo: true },
  ];
  assert.deepEqual(ordenarCanaisTv(c).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDeCanaisTv(c), { total: 4, ativos: 3, institucionais: 1 });
});

test('sessões da TV: ativas primeiro; duração legível; resumo', () => {
  const s = [
    { id: '1', status: 'ENCERRADA', entrou_em: '2026-12-15T10:00:00Z', duracao_segundos: 3900 },
    { id: '2', status: 'ATIVA', entrou_em: '2026-12-15T09:00:00Z', duracao_segundos: 0 },
    { id: '3', status: 'ENCERRADA', entrou_em: '2026-12-15T11:00:00Z', duracao_segundos: 45 },
  ];
  assert.deepEqual(ordenarSessoesTv(s).map((x) => x.id), ['2', '3', '1']);
  assert.equal(textoDuracaoTv(45), '45 s');
  assert.equal(textoDuracaoTv(720), '12 min');
  assert.equal(textoDuracaoTv(3900), '1 h 05 min');
  assert.equal(textoDuracaoTv(0), '—');
  assert.deepEqual(resumoDeSessoesTv(s), { total: 3, ativas: 1, segundosVistos: 3945 });
});

test('exposições de guias: recentes primeiro; total por item e automáticas', () => {
  const e = [
    { id: '1', item_id: 'a', item_titulo: 'Guia A', origem: 'AUTO', data_hora: '2026-12-14T10:00:00Z' },
    { id: '2', item_id: 'a', item_titulo: 'Guia A', origem: 'MANUAL', data_hora: '2026-12-15T10:00:00Z' },
    { id: '3', item_id: 'b', item_titulo: 'Guia B', origem: 'AUTO', data_hora: '2026-12-13T10:00:00Z' },
    { id: '4', origem: 'AUTO' },
  ];
  assert.deepEqual(ordenarExposicoesGuia(e).map((x) => x.id), ['2', '1', '3', '4']);
  assert.deepEqual(totalPorItemGuia(e), [
    { item_id: 'a', titulo: 'Guia A', total: 2, automaticas: 1 },
    { item_id: 'b', titulo: 'Guia B', total: 1, automaticas: 1 },
  ]);
});
