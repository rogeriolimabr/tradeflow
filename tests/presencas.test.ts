// Recurso `presencas` (réplica de AtaPresenca do Base44): travas no servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const p1 = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  return { ...t, r: t.registros, p1, promotor1 };
}

test('entrada pelo botão confirma; a automática fica a confirmar e o promotor não a confirma', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2, hora_entrada: '07:50' });
    assert.equal(a.estado_entrada, 'CONFIRMADO');
    assert.equal(a.colaborador_id, t.p1.id);
    const p2 = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR' });
    const b = t.r.criar(t.gestor1, 'presencas', { colaborador_id: p2.id, data: '2026-12-08', origem_registo: 'AUTOMATICO', estado_entrada: 'CONFIRMADO', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 });
    assert.equal(b.estado_entrada, 'ENTRADA_A_CONFIRMAR');
    const c = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-09', origem_registo: 'AUTOMATICO', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 });
    const dep = t.r.atualizar(t.promotor1, 'presencas', c.id, { estado_entrada: 'CONFIRMADO' });
    assert.equal(dep.estado_entrada, 'ENTRADA_A_CONFIRMAR');
    assert.equal(t.r.atualizar(t.gestor1, 'presencas', c.id, { estado_entrada: 'CONFIRMADO' }).estado_entrada, 'CONFIRMADO');
  } finally { t.fechar(); }
});

test('GPS: com GPS exige coordenadas; sem GPS exige motivo e justificação; só a supervisão confirma', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS' })).detalhes.erros.geo_lat);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'SEM_GPS' })).detalhes.erros.gps_motivo);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'SEM_GPS', gps_motivo: 'GPS_SEM_SINAL' })).detalhes.erros.gps_justificacao);
    const a = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'SEM_GPS', gps_motivo: 'GPS_SEM_SINAL', gps_justificacao: 'Subsolo' });
    const dep = t.r.atualizar(t.promotor1, 'presencas', a.id, { gps_confirmado: true });
    assert.equal(dep.gps_confirmado, false);
    const ok = t.r.atualizar(t.gestor1, 'presencas', a.id, { gps_confirmado: true });
    assert.equal(ok.gps_confirmado, true);
    assert.ok(ok.gps_confirmado_por && ok.gps_confirmado_em);
  } finally { t.fechar(); }
});

test('entrada antecipada até 15 min é calculada pelo servidor', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2, hora_entrada: '07:50', inicio_turno: '08:00', entrada_antecipada: false });
    assert.equal(a.entrada_antecipada, true);
    assert.equal(a.entrada_antecipada_min, 10);
  } finally { t.fechar(); }
});

test('saída: exige confirmação explícita; depois do turno fica fora_turno; por outro só a supervisão e com justificação', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2, hora_entrada: '08:00' });
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'presencas', a.id, { hora_saida: '15:00' })).detalhes.erros.confirmacao_saida_explicita);
    const b = t.r.atualizar(t.promotor1, 'presencas', a.id, { hora_saida: '17:30', confirmacao_saida_explicita: true, motivo_fecho: 'FALSO' });
    assert.equal(b.motivo_fecho, 'SAIDA_APOS_TURNO');
    assert.equal(b.fora_turno, true);
    const c = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-09', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 });
    const d = t.r.atualizar(t.promotor1, 'presencas', c.id, { hora_saida: '15:00', confirmacao_saida_explicita: true });
    assert.equal(d.motivo_fecho, 'SAIDA_COLABORADOR');
    const e = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-10', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 });
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'presencas', e.id, { hora_saida: '15:00', confirmacao_saida_explicita: true })).detalhes.erros.motivo_fecho);
    const f = t.r.atualizar(t.gestor1, 'presencas', e.id, { hora_saida: '15:00', confirmacao_saida_explicita: true, justificacao_fecho: 'Esqueceu-se' });
    assert.equal(f.motivo_fecho, 'FECHO_PELA_SUPERVISAO');
  } finally { t.fechar(); }
});

test('uma presença por colaborador e dia; colaborador e data não mudam', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 });
    assert.throws(() => t.r.criar(t.promotor1, 'presencas', { data: '2026-12-08', gps_status: 'COM_GPS', geo_lat: -8.8, geo_lng: 13.2 }));
    assert.equal(t.r.atualizar(t.promotor1, 'presencas', a.id, { data: '2026-12-01' }).data, '2026-12-08');
  } finally { t.fechar(); }
});
