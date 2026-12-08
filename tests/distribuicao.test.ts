// Distribuição de roteiros (réplica de distribuirRoteiros do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorProximidade, distribuirRoteiros, otimizarRota } from '../src/modulos/campo/distribuicao.ts';

const L = (id: string, lat?: number, lng?: number, cliente?: string) => ({ id, nome: `Loja ${id}`, latitude: lat, longitude: lng, cliente_id: cliente });

test('loja vai para o promotor mais próximo; sem coordenadas reparte em rodízio', () => {
  const ps = [{ id: 'p1', ultimo_login_geo: { lat: -8.8, lng: 13.2 } }, { id: 'p2', ultimo_login_geo: { lat: -9.5, lng: 14.0 } }];
  const g = agruparPorProximidade([L('a', -8.81, 13.21), L('b', -9.49, 13.99), L('c'), L('d')], ps);
  assert.deepEqual(g.p1?.map((l) => l.id), ['a', 'c']);
  assert.deepEqual(g.p2?.map((l) => l.id), ['b', 'd']);
  assert.deepEqual(agruparPorProximidade([], ps), {});
});

test('rota otimizada: vizinho mais próximo, distâncias e tempo (25 km/h + 10 min por loja)', () => {
  const vazia = otimizarRota([]);
  assert.deepEqual(vazia, { rota: [], distancia_total_m: 0, tempo_estimado_min: 0 });
  const r = otimizarRota([L('longe', -8.9, 13.289), L('perto', -8.84, 13.289)], { lat: -8.839, lng: 13.289 });
  assert.deepEqual(r.rota.map((p) => p.id), ['perto', 'longe']);
  assert.equal(r.distancia_total_m, r.rota.reduce((s, p) => s + p.distancia_m, 0));
  assert.equal(r.tempo_estimado_min, Math.round((r.distancia_total_m / 1000 / 25) * 60) + 20);
});

test('distribuir: só equipa com supervisor, sem promotor que já tem roteiro, lojas do cliente ou sem cliente', () => {
  const equipas = [{ id: 'e1', supervisor_id: 's', cliente_id: 'c1' }, { id: 'e2', cliente_id: 'c1' }];
  const ps = [{ id: 'p1', equipe_id: 'e1' }, { id: 'p2', equipe_id: 'e1' }, { id: 'p3', equipe_id: 'e2' }];
  const lojas = [L('a', -8.8, 13.2, 'c1'), L('b', -8.8, 13.2, 'c2'), L('c', -8.8, 13.2)];
  const r = distribuirRoteiros(equipas, ps, lojas, ['p2']);
  assert.equal(r.length, 1);
  assert.equal(r[0]?.promotor_id, 'p1');
  assert.deepEqual(r[0]?.loja_ids.sort(), ['a', 'c']);
  assert.deepEqual(distribuirRoteiros(equipas, ps, [], []), []);
});
