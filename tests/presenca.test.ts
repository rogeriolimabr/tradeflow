// Presença diária (réplica de AtaPresenca e Ponto.jsx do Base44).
import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoEntrada, contaComoPresenca, erroGps, erroConfirmarGps, entradaAntecipada, decidirSaida, diferencaDispositivoMin } from '../src/modulos/campo/presenca.ts';

test('entrada automática fica a confirmar e não conta como presença', () => {
  assert.equal(estadoEntrada('BOTAO'), 'CONFIRMADO');
  assert.equal(estadoEntrada('AUTOMATICO'), 'ENTRADA_A_CONFIRMAR');
  assert.equal(contaComoPresenca({ estado_entrada: 'ENTRADA_A_CONFIRMAR', status: 'PRESENTE' }), false);
  assert.equal(contaComoPresenca({ estado_entrada: 'CONFIRMADO', status: 'PRESENTE' }), true);
  assert.equal(contaComoPresenca({ status: 'FALTA' }), false);
});

test('GPS: com GPS exige coordenadas; sem GPS exige motivo e justificação (≤ 300)', () => {
  assert.equal(erroGps({ gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 }), null);
  assert.equal(erroGps({ gps_status: 'COM_GPS' })?.campo, 'geo_lat');
  assert.equal(erroGps({ gps_status: 'SEM_GPS' })?.campo, 'gps_motivo');
  assert.equal(erroGps({ gps_status: 'SEM_GPS', gps_motivo: 'GPS_SEM_SINAL' })?.campo, 'gps_justificacao');
  assert.equal(erroGps({ gps_status: 'SEM_GPS', gps_motivo: 'GPS_SEM_SINAL', gps_justificacao: 'Sem sinal na loja' }), null);
  assert.equal(erroGps({ gps_status: 'GPS_PENDENTE', gps_justificacao: 'x'.repeat(301) })?.campo, 'gps_justificacao');
});

test('só a supervisão confirma ponto sem GPS', () => {
  assert.match(erroConfirmarGps(false, 'SEM_GPS') ?? '', /supervisão/);
  assert.match(erroConfirmarGps(true, 'COM_GPS') ?? '', /sem GPS/);
  assert.equal(erroConfirmarGps(true, 'SEM_GPS'), null);
});

test('entrada antecipada: só na janela de 15 min antes do turno', () => {
  assert.deepEqual(entradaAntecipada('07:47', '08:00'), { entrada_antecipada: true, entrada_antecipada_min: 13 });
  assert.equal(entradaAntecipada('07:40', '08:00').entrada_antecipada, false);
  assert.equal(entradaAntecipada('08:05', '08:00').entrada_antecipada, false);
  assert.equal(entradaAntecipada('08:00', '08:00').entrada_antecipada_min, 0);
});

test('saída: confirmação explícita, fora do turno só marca, supervisão exige justificação', () => {
  const base = { utilizadorId: 'u1', donoId: 'u1', veEquipa: false, confirmacaoExplicita: true, horaSaida: '15:30', hoje: true };
  assert.equal(decidirSaida({ ...base, confirmacaoExplicita: false }).erro?.campo, 'confirmacao_saida_explicita');
  assert.equal(decidirSaida({ ...base, horaSaida: 'abc' }).erro?.campo, 'hora_saida');
  assert.equal(decidirSaida(base).motivo_fecho, 'SAIDA_COLABORADOR');
  const tarde = decidirSaida({ ...base, horaSaida: '17:10' });
  assert.equal(tarde.erro, undefined);
  assert.equal(tarde.fora_turno, true);
  assert.equal(tarde.motivo_fecho, 'SAIDA_APOS_TURNO');
  assert.equal(decidirSaida({ ...base, utilizadorId: 'u2' }).erro?.campo, 'hora_saida');
  assert.equal(decidirSaida({ ...base, utilizadorId: 'u2', veEquipa: true }).erro?.campo, 'motivo_fecho');
  const sup = decidirSaida({ ...base, utilizadorId: 'u2', veEquipa: true, justificacao: 'Esqueceu-se' });
  assert.equal(sup.origem_fecho, 'PAINEL_PONTOS_SUPERVISOR');
});

test('diferença dispositivo↔servidor em minutos', () => {
  assert.equal(diferencaDispositivoMin('2026-12-08T10:10:00Z', '2026-12-08T10:00:00Z'), 10);
  assert.equal(diferencaDispositivoMin('x', '2026-12-08T10:00:00Z'), null);
});
