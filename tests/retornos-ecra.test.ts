import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acoesRetorno, agruparRetornos, entradaAcaoRetorno, faltaReceber, porLibertar } from '../src/modulos/kubuka/retornos-ecra.ts';

const rs = [
  { id: 'a', status: 'PENDENTE', quantidade: 10, quantidade_recebida: 0 },
  { id: 'b', status: 'RECEBIDA_PARCIAL', quantidade: 10, quantidade_recebida: 4, quantidade_retida_un: 2 },
  { id: 'c', status: 'RECEBIDA', quantidade: 10, quantidade_recebida: 10, quantidade_retida_un: 3, quantidade_conforme_inspecionada: 2, quantidade_liberada_un: 0 },
  { id: 'd', status: 'RECEBIDA', quantidade: 5, quantidade_recebida: 5, quantidade_retida_un: 0 },
  { id: 'e', status: 'ANULADA', quantidade: 5 },
  { id: 'f', status: 'PENDENTE', quantidade: 5, arquivado: true },
];

test('retornos: grupos por receber, retidos e tratados; anulados/arquivados fora; retido parcial só em «por receber»', () => {
  const g = agruparRetornos(rs);
  assert.deepEqual(g.map((x) => x.chave), ['por_receber', 'retidos', 'tratados']);
  assert.deepEqual(g[0]!.retornos.map((r) => r.id), ['a', 'b']);
  assert.deepEqual(g[1]!.retornos.map((r) => r.id), ['c']);
  assert.deepEqual(g[2]!.retornos.map((r) => r.id), ['d']);
  assert.deepEqual(agruparRetornos([{ id: 'x', status: 'ANULADA' }]), []);
});

test('retornos: falta receber e por libertar nunca são negativos', () => {
  assert.equal(faltaReceber({ quantidade: 10, quantidade_recebida: 4 }), 6);
  assert.equal(faltaReceber({ quantidade: 10, quantidade_recebida: 12 }), 0);
  assert.equal(porLibertar({ quantidade_conforme_inspecionada: 2, quantidade_liberada_un: 3 }), 0);
  assert.equal(porLibertar({ quantidade_conforme_inspecionada: '5', quantidade_liberada_un: '2' }), 3);
});

test('retornos: ações pelo estado (receber enquanto falta; inspecionar com retido; libertar o conforme inspecionado)', () => {
  assert.deepEqual(acoesRetorno(rs[0]!).map((a) => a.chave), ['receber']);
  assert.deepEqual(acoesRetorno(rs[1]!).map((a) => a.chave), ['receber', 'inspecionar']);
  assert.deepEqual(acoesRetorno(rs[2]!).map((a) => a.chave), ['inspecionar', 'libertar']);
  assert.deepEqual(acoesRetorno(rs[3]!), []);
  assert.deepEqual(acoesRetorno(rs[4]!), []);
  assert.deepEqual(acoesRetorno(rs[5]!), []);
});

test('retornos: receber exige quantidade até ao que falta e condição à chegada', () => {
  const r = rs[1]!;
  assert.deepEqual(entradaAcaoRetorno(r, 'receber', '6', 'DANIFICADA'), { ok: true, campos: { rececao_quantidade: 6, rececao_condicao: 'DANIFICADA' } });
  assert.equal(entradaAcaoRetorno(r, 'receber', '7', 'CONFORME').ok, false);
  assert.equal(entradaAcaoRetorno(r, 'receber', '0', 'CONFORME').ok, false);
  assert.equal(entradaAcaoRetorno(r, 'receber', '3', '').ok, false); // sem condição escolhida (#469)
  assert.equal(entradaAcaoRetorno(r, 'inspecionar', '3', '').ok, false);
  assert.equal(entradaAcaoRetorno(r, 'receber', '3', 'MISTA').ok, false);
});

test('retornos: inspecionar aceita conforme 0 até ao retido; libertar até ao conforme por libertar', () => {
  const r = rs[2]!;
  assert.deepEqual(entradaAcaoRetorno(r, 'inspecionar', '0', 'DANIFICADA'), { ok: true, campos: { inspecao_condicao: 'DANIFICADA', inspecao_conforme: 0 } });
  assert.deepEqual(entradaAcaoRetorno(r, 'inspecionar', '2,5', 'MISTA'), { ok: true, campos: { inspecao_condicao: 'MISTA', inspecao_conforme: 2.5 } });
  assert.equal(entradaAcaoRetorno(r, 'inspecionar', '4', 'MISTA').ok, false);
  assert.equal(entradaAcaoRetorno(r, 'inspecionar', '', 'MISTA').ok, false);
  assert.deepEqual(entradaAcaoRetorno(r, 'libertar', '2', ''), { ok: true, campos: { liberacao_quantidade: 2 } });
  assert.equal(entradaAcaoRetorno(r, 'libertar', '3', '').ok, false);
});
