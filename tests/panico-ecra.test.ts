// T33 — regras puras do ecrã do Botão do Pânico.
import test from 'node:test';
import assert from 'node:assert/strict';
import { corpoPedidoPanico, errosPanico, estadoPanico, FORM_PANICO_VAZIO, ligacaoWhatsApp, textoPartilhaPanico } from '../src/modulos/organizacao/panico-ecra.ts';

const ok = { ...FORM_PANICO_VAZIO, loja_nome: ' Kero ', produto: 'Óleo 1L', foto_url: 'f.jpg' };

test('loja, produto e foto são obrigatórios', () => {
  assert.deepEqual(Object.keys(errosPanico(FORM_PANICO_VAZIO)).sort(), ['foto_url', 'loja_nome', 'produto']);
  assert.deepEqual(errosPanico(ok), {});
  assert.ok(errosPanico({ ...ok, loja_nome: '   ' }).loja_nome);
});

test('corpo: só campos do cliente, sem preço/estado; GPS só se válido', () => {
  const c = corpoPedidoPanico(ok, { latitude: -8.8, longitude: 13.2 });
  assert.deepEqual(c, { loja_nome: 'Kero', produto: 'Óleo 1L', foto_url: 'f.jpg', gps_lat: -8.8, gps_lng: 13.2 });
  for (const k of ['preco_kz', 'estado', 'bonus_promotor_kz', 'solicitante_id']) assert.equal(k in c, false);
  assert.equal('gps_lat' in corpoPedidoPanico(ok, null), false);
  assert.equal('gps_lat' in corpoPedidoPanico(ok, { latitude: 99, longitude: 13 }), false);
  assert.equal('gps_lng' in corpoPedidoPanico(ok, { latitude: 1, longitude: Number.NaN }), false);
  assert.equal(corpoPedidoPanico({ ...ok, descricao: ' x ', telefone: '923' }, null).descricao, 'x');
});

test('estado desconhecido não rebenta; partilha só com dados reais', () => {
  assert.equal(estadoPanico('novo').cor, 'vermelho');
  assert.deepEqual([estadoPanico('x').rotulo, estadoPanico('x').cor], ['x', 'cinza']);
  assert.equal(textoPartilhaPanico({ loja_nome: 'Kero', produto: 'Óleo' }), 'Gôndola vazia em Kero: falta Óleo.');
  assert.match(textoPartilhaPanico({ loja_nome: 'K', produto: 'P', gps_lat: -8.8, gps_lng: 13.2 }), /maps\.google\.com\/\?q=-8\.8,13\.2/);
  assert.match(ligacaoWhatsApp('a b'), /^https:\/\/wa\.me\/\?text=a%20b$/);
});
