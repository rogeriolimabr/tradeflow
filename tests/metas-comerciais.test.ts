// T60a — regras das metas comerciais (réplica de metasOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mesLuanda, alvoDoApuramento, validarMes, criarMeta, apurarMetas, ErroMeta, type EventoMeta, type MetaRegisto } from '../src/modulos/quero/metas-comerciais.ts';

// tipo-unknown: qualquer função de teste pode ser executada
const estado = (fn: () => unknown): number | undefined => { try { fn(); } catch (e) { return e instanceof ErroMeta ? e.status : -1; } return undefined; };

test('mês em hora de Luanda: 23:30 UTC do último dia já é o mês seguinte', () => {
  assert.equal(mesLuanda('2026-11-30T23:30:00Z'), '2026-12');
  assert.equal(mesLuanda('2026-11-30T22:59:00Z'), '2026-11');
  assert.equal(estado(() => mesLuanda('xx')), 400);
});

test('só perfis de gestão/venda apuram; vendedor só vê as suas; mês AAAA-MM', () => {
  assert.equal(estado(() => alvoDoApuramento('CLIENTE', 'u1', undefined)), 403);
  assert.equal(alvoDoApuramento('VENDEDOR', 'u1', 'u2'), 'u1');
  assert.equal(alvoDoApuramento('ADMIN', 'u1', 'u2'), 'u2');
  assert.equal(validarMes(undefined, '2026-12-08T10:00:00Z'), '2026-12');
  assert.equal(estado(() => validarMes('2026-13', 'x')), 400);
  assert.equal(estado(() => validarMes('26-12', 'x')), 400);
});

test('criar meta: só admin, campos obrigatórios, Kz inteiro, rascunho por omissão, ambiente do responsável', () => {
  const base = { user_id: 'u1', periodo: '2026-12', tipo: 'VALOR', valor_meta: 1000.4 };
  assert.equal(estado(() => criarMeta('GESTOR', base, false)), 403);
  assert.equal(estado(() => criarMeta('ADMIN', { ...base, user_id: '' }, false)), 400);
  assert.equal(estado(() => criarMeta('ADMIN', { ...base, periodo: '2026-1' }, false)), 400);
  assert.equal(estado(() => criarMeta('ADMIN', { ...base, valor_meta: -1 }, false)), 400);
  const m = criarMeta('ADMIN', base, true);
  assert.deepEqual([m.valor_meta, m.status, m.is_teste], [1000, 'RASCUNHO', true]);
});

const ev = (tipo: EventoMeta['tipo'], valor: number, data_hora: string, vendedor_id = 'v1', is_teste = false): EventoMeta => ({ tipo, valor, data_hora, vendedor_id, is_teste });
const meta = (o: Partial<MetaRegisto> = {}): MetaRegisto => ({ id: 'm1', user_id: 'v1', periodo: '2026-12', tipo: 'VALOR', valor_meta: 10000, status: 'ATIVA', is_teste: false, ...o });

test('apuramento: eventos no mês certo, devolução e cancelamento entram no mês da sua data', () => {
  const eventos = [ev('RECONHECIMENTO', 8000, '2026-12-02T10:00:00Z'), ev('DEVOLUCAO_RECEBIDA', -1000, '2026-12-05T10:00:00Z'), ev('CANCELAMENTO_VENDA', -500, '2026-12-06T10:00:00Z'), ev('RECONHECIMENTO', 9999, '2026-11-20T10:00:00Z')];
  const r = apurarMetas(eventos, [meta()], '2026-12', false, '');
  assert.deepEqual([r.vendedores[0]?.reconhecido, r.vendedores[0]?.devolucoes, r.vendedores[0]?.cancelamentos, r.vendedores[0]?.resultado, r.total], [8000, -1000, -500, 6500, 6500]);
  assert.equal(apurarMetas(eventos, [], '2026-11', false, '').total, 9999);
});

test('apuramento: ambiente teste/real nunca se mistura, nem nos eventos nem nas metas', () => {
  const eventos = [ev('RECONHECIMENTO', 100, '2026-12-02T10:00:00Z', 'v1', true), ev('RECONHECIMENTO', 700, '2026-12-02T10:00:00Z')];
  assert.equal(apurarMetas(eventos, [], '2026-12', false, '').total, 700);
  assert.equal(apurarMetas(eventos, [], '2026-12', true, '').total, 100);
  assert.equal(apurarMetas(eventos, [meta({ is_teste: true })], '2026-12', false, '').vendedores[0]?.meta, null);
});

test('metas: só ATIVA e do período; cumprimento só com meta > 0; filtro por vendedor', () => {
  const eventos = [ev('RECONHECIMENTO', 5000, '2026-12-02T10:00:00Z'), ev('RECONHECIMENTO', 300, '2026-12-03T10:00:00Z', 'v2')];
  assert.equal(apurarMetas(eventos, [meta()], '2026-12', false, '').vendedores.find((v) => v.user_id === 'v1')?.cumprimento_percent, 50);
  for (const m of [meta({ status: 'RASCUNHO' }), meta({ status: 'ENCERRADA' }), meta({ periodo: '2026-11' })]) assert.equal(apurarMetas(eventos, [m], '2026-12', false, '').vendedores.find((v) => v.user_id === 'v1')?.meta, null);
  assert.equal(apurarMetas(eventos, [meta({ valor_meta: 0 })], '2026-12', false, '').vendedores.find((v) => v.user_id === 'v1')?.cumprimento_percent, null);
  const so = apurarMetas(eventos, [], '2026-12', false, 'v2');
  assert.deepEqual([so.vendedores.length, so.total], [1, 300]);
});
