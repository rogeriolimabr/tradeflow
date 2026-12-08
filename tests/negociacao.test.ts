// T71a — travas de demandas, ofertas e contrapropostas (réplica do app Demanda): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validarOferta, podeLerOferta, marcarVistas, decidirOferta, criarContraproposta, responderContraproposta, ErroNegociacao, type DemandaNegociacao } from '../src/modulos/quero/negociacao.ts';

// tipo-unknown: qualquer função de teste pode ser executada
const estado = (fn: () => unknown): number | undefined => { try { fn(); } catch (e) { return e instanceof ErroNegociacao ? e.status : -1; } return undefined; };
const demanda: DemandaNegociacao = { dono_id: 'comprador', estado: 'ABERTA', visibilidade: 'PUBLICA' };
const oferta = { preco_unitario_kz: 1500.4, descricao: 'Boa' };
const agora = '2026-12-08T10:00:00Z';

test('oferta: preço e descrição obrigatórios, Kz inteiro, nasce ENVIADA', () => {
  assert.equal(estado(() => validarOferta('v', demanda, { descricao: 'x' }, agora)), 400);
  assert.equal(estado(() => validarOferta('v', demanda, { preco_unitario_kz: 10, descricao: ' ' }, agora)), 400);
  const o = validarOferta('v', demanda, oferta, agora);
  assert.equal(o.preco_unitario_kz, 1500);
  assert.equal(o.estado, 'ENVIADA');
});

test('oferta: demanda encerrada, própria demanda e prazo final passado são recusados', () => {
  assert.equal(estado(() => validarOferta('v', { ...demanda, estado: 'CANCELADA' }, oferta, agora)), 400);
  assert.equal(estado(() => validarOferta('comprador', demanda, oferta, agora)), 400);
  assert.equal(estado(() => validarOferta('v', { ...demanda, prazo_final: '2026-12-01T00:00:00Z' }, oferta, agora)), 400);
});

test('oferta: demanda para convidados só aceita convidados', () => {
  const d: DemandaNegociacao = { ...demanda, visibilidade: 'CONVIDADOS', convidados: ['v1'] };
  assert.equal(estado(() => validarOferta('v2', d, oferta, agora)), 403);
  assert.equal(estado(() => validarOferta('v1', d, oferta, agora)), undefined);
});

test('leitura da oferta: só o vendedor e o dono da demanda', () => {
  assert.equal(podeLerOferta('v', 'v', 'comprador'), true);
  assert.equal(podeLerOferta('comprador', 'v', 'comprador'), true);
  assert.equal(podeLerOferta('outro', 'v', 'comprador'), false);
});

test('marcar vistas: só o dono; só as ENVIADAS mudam', () => {
  assert.equal(estado(() => marcarVistas('v', 'comprador', ['ENVIADA'])), 403);
  assert.deepEqual(marcarVistas('comprador', 'comprador', ['ENVIADA', 'ACEITE', 'RECUSADA']), ['VISTA', 'ACEITE', 'RECUSADA']);
});

test('decidir oferta: só o dono, decisão válida, uma só vez', () => {
  assert.equal(estado(() => decidirOferta('v', 'comprador', 'VISTA', 'ACEITE')), 403);
  assert.equal(estado(() => decidirOferta('comprador', 'comprador', 'VISTA', 'TALVEZ')), 400);
  assert.equal(estado(() => decidirOferta('comprador', 'comprador', 'ACEITE', 'RECUSADA')), 409);
  assert.equal(decidirOferta('comprador', 'comprador', 'VISTA', 'ACEITE'), 'ACEITE');
});

test('contraproposta: só participantes, destinatário é a outra parte, preço ≥ 0', () => {
  const ctx = { demandaDonoId: 'comprador', ofertaVendedorId: 'v', ofertaDemandaIgual: true };
  assert.equal(estado(() => criarContraproposta('x', ctx, 'v', 100)), 403);
  assert.equal(estado(() => criarContraproposta('comprador', ctx, 'comprador', 100)), 400);
  assert.equal(estado(() => criarContraproposta('comprador', ctx, 'v', -1)), 400);
  assert.equal(estado(() => criarContraproposta('comprador', ctx, 'v', null)), 400);
  assert.equal(estado(() => criarContraproposta('comprador', { ...ctx, ofertaDemandaIgual: false }, 'v', 100)), 400);
  assert.equal(criarContraproposta('v', ctx, 'comprador', 99.6).preco_kz, 100);
});

test('responder contraproposta: só o destinatário, uma vez; aceitar leva o preço à oferta', () => {
  assert.equal(estado(() => responderContraproposta('x', 'v', 'PENDENTE', 'ACEITE', 90)), 403);
  assert.equal(estado(() => responderContraproposta('v', 'v', 'ACEITE', 'ACEITE', 90)), 409);
  assert.equal(estado(() => responderContraproposta('v', 'v', 'PENDENTE', 'TALVEZ', 90)), 400);
  assert.equal(responderContraproposta('v', 'v', 'PENDENTE', 'ACEITE', 90).novo_preco_oferta_kz, 90);
  assert.equal(responderContraproposta('v', 'v', 'PENDENTE', 'RECUSADA', 90).novo_preco_oferta_kz, undefined);
});
