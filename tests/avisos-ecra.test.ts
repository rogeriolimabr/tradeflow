// T50 — regras puras do ecrã de Avisos do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avisosParaMostrar, avisoVisivel, corDoAviso, publicoDaFuncao, type AvisoEcra } from '../src/modulos/campo/avisos-ecra.ts';

const a = (id: string, o: Partial<AvisoEcra> = {}): AvisoEcra => ({ id, titulo: id, mensagem: 'm', tipo: 'info', publico_alvo: 'TODOS', ...o });

test('período e ativo: datas inclusivas, inativo nunca', () => {
  assert.equal(avisoVisivel(a('x', { exibe_de: '2026-12-15' }), '2026-12-14', null), false);
  assert.equal(avisoVisivel(a('x', { exibe_de: '2026-12-14', exibe_ate: '2026-12-14' }), '2026-12-14', null), true);
  assert.equal(avisoVisivel(a('x', { exibe_ate: '2026-12-13' }), '2026-12-14', null), false);
  assert.equal(avisoVisivel(a('x', { ativo: false }), '2026-12-14', null), false);
});

test('público: promotora não vê avisos de supervisores; gestão (null) vê tudo', () => {
  const sup = a('s', { publico_alvo: 'SUPERVISORES' });
  assert.equal(avisoVisivel(sup, '2026-12-14', publicoDaFuncao('PROMOTORA')), false);
  assert.equal(avisoVisivel(sup, '2026-12-14', publicoDaFuncao('SUPERVISOR')), true);
  assert.equal(avisoVisivel(sup, '2026-12-14', null), true);
  assert.equal(avisoVisivel(a('t'), '2026-12-14', 'PROMOTORAS'), true);
  assert.equal(publicoDaFuncao('GERENTE'), null);
});

test('ordem: fixado, depois destaque, depois o mais recente', () => {
  const l = avisosParaMostrar([
    a('antigo', { criado_em: '2026-12-01' }), a('novo', { criado_em: '2026-12-10' }),
    a('dest', { destaque: true, criado_em: '2026-12-02' }), a('fix', { fixado: true, criado_em: '2026-11-01' }),
  ], '2026-12-14', null);
  assert.deepEqual(l.map((x) => x.id), ['fix', 'dest', 'novo', 'antigo']);
  assert.equal(corDoAviso('urgente'), 'vermelho');
  assert.equal(corDoAviso('outro'), 'azul');
});
