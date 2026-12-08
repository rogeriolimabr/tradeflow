import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoPermitido, erroAnulacao, anulacaoNova } from '../src/modulos/campo/ponto.ts';

test('tipo: só a equipa marca falta/folga/férias/atestado', () => {
  assert.equal(tipoPermitido(false, 'NORMAL'), null);
  assert.equal(tipoPermitido(false, undefined), null);
  assert.match(tipoPermitido(false, 'FALTA') ?? '', /supervisão/);
  assert.match(tipoPermitido(false, 'ATESTADO') ?? '', /supervisão/);
  assert.equal(tipoPermitido(true, 'FALTA'), null);
});

test('anulação: só faltas, motivo obrigatório, uma vez e sem desfazer (anularFaltaPonto)', () => {
  assert.equal(erroAnulacao({ tipo: 'FALTA' }, { tipo: 'FALTA', anulado: true, motivo_anulacao: 'Atestado entregue' }), null);
  assert.equal(erroAnulacao({ tipo: 'NORMAL' }, { tipo: 'NORMAL', anulado: true, motivo_anulacao: 'x' })?.campo, 'anulado');
  assert.equal(erroAnulacao({ tipo: 'FALTA' }, { tipo: 'FALTA', anulado: true, motivo_anulacao: '   ' })?.campo, 'motivo_anulacao');
  assert.equal(erroAnulacao({ tipo: 'FALTA', anulado: true, motivo_anulacao: 'a' }, { tipo: 'FALTA', anulado: true, motivo_anulacao: 'b' })?.texto, 'Esta falta já está anulada.');
  assert.equal(erroAnulacao({ tipo: 'FALTA', anulado: true, motivo_anulacao: 'a' }, { tipo: 'FALTA', anulado: false })?.texto, 'A anulação não se desfaz.');
  assert.equal(erroAnulacao({ tipo: 'FALTA', anulado: true, motivo_anulacao: 'a' }, { tipo: 'FALTA', anulado: true, motivo_anulacao: 'a' }), null);
  assert.equal(anulacaoNova({ tipo: 'FALTA' }, { tipo: 'FALTA', anulado: true }), true);
  assert.equal(anulacaoNova({ tipo: 'FALTA', anulado: true }, { tipo: 'FALTA', anulado: true }), false);
});
