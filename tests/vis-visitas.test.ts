// Visitas de Visibilidade PDV (Vis_Visita e visCheckInOut do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { avaliarGpsVis, diferencaRelogioMin, RAIO_VIS_M } from '../src/modulos/campo/visibilidade.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };

// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const hoje = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

// tipo-unknown: coordenadas de loja de teste, de qualquer tipo
function cenario(coords: Record<string, unknown> = { latitude: -8.8383, longitude: 13.2344 }) {
  const t = ambiente();
  const r = t.registros;
  const loja = r.criar(t.gestor1, 'lojas', { nome: 'Loja Vis', ...coords });
  const col = r.criar(t.gestor1, 'colaboradores', { nome: 'Merch', funcao: 'PROMOTOR' });
  const usr = r.criar(t.admin, 'usuarios', { nome: 'Merch', email: 'merch@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const promotor = { ...t.promotor1, id: String(usr.id), colaborador_id: col.id };
  const config = r.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  const membro = r.criar(t.gestor1, 'vis_membros', { usuario_id: usr.id, papel: 'MERCHANDISER' });
  const comPonto = () => r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  return { ...t, r, loja, col, promotor, comPonto, config, membro };
}

test('regra pura: raio de 250 m, sem referência e relógio', () => {
  const loja = { latitude: -8.8383, longitude: 13.2344 };
  assert.equal(RAIO_VIS_M, 250);
  assert.equal(avaliarGpsVis(loja, -8.8383, 13.2344).status, 'CHECKIN_FEITO');
  const longe = avaliarGpsVis(loja, -8.8283, 13.2344);
  assert.equal(longe.status, 'FORA_DO_RAIO');
  assert.ok((longe.distancia_loja_m ?? 0) > 250);
  assert.equal(avaliarGpsVis({ ...loja, coordenada_por_confirmar: true }, -8.8383, 13.2344).motivo_sem_referencia, 'Coordenada da loja por confirmar');
  assert.equal(avaliarGpsVis({}, 1, 1).motivo_sem_referencia, 'Loja sem coordenada GPS');
  assert.equal(avaliarGpsVis(loja, null, null).distancia_loja_m, null);
  assert.equal(diferencaRelogioMin('2026-12-08T10:10:00Z', new Date('2026-12-08T10:00:00Z')), 10);
  assert.equal(diferencaRelogioMin('lixo', new Date()), null);
});

test('trava: sem ponto de entrada no dia não há check-in', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id })).detalhes.erros.colaborador_id);
  t.fechar();
});

test('trava: hora, data, estado e distância vêm do servidor; fora do raio marca mas não bloqueia', () => {
  const t = cenario();
  t.comPonto();
  const v = t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id, checkin_lat: -8.8283, checkin_lng: 13.2344, status: 'CHECKOUT_FEITO', checkin_em: '2000-01-01T00:00:00Z', fora_do_raio: false, dispositivo_em: new Date(Date.now() + 600_000).toISOString() });
  assert.equal(v.status, 'FORA_DO_RAIO');
  assert.equal(v.fora_do_raio, true);
  assert.equal(v.raio_configurado_m, 250);
  assert.notEqual(v.checkin_em, '2000-01-01T00:00:00Z');
  assert.ok(Number(v.distancia_loja_m) > 250);
  assert.ok(Math.abs(Number(v.diff_dispositivo_servidor_min) - 10) <= 1);
  t.fechar();
});

test('trava: loja sem coordenada regista SEM_REFERENCIA_GPS sem bloquear', () => {
  const t = cenario({});
  t.comPonto();
  const v = t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id, checkin_lat: -8.8, checkin_lng: 13.2 });
  assert.equal(v.status, 'SEM_REFERENCIA_GPS');
  assert.equal(v.loja_sem_referencia, true);
  assert.equal(v.distancia_loja_m, null);
  t.fechar();
});

test('trava: só um check-in aberto por loja e dia', () => {
  const t = cenario();
  t.comPonto();
  t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id });
  assert.ok(erroDe(() => t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id })).detalhes.erros.loja_id);
  t.fechar();
});

test('trava: o check-out exige confirmação, a hora é do servidor e só se faz uma vez', () => {
  const t = cenario();
  t.comPonto();
  const v = t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id, checkin_lat: -8.8383, checkin_lng: 13.2344 });
  const id = String(v.id);
  assert.ok(erroDe(() => t.r.atualizar(t.promotor, 'vis_visitas', id, { checkout_lat: -8.8383, checkout_lng: 13.2344 })).detalhes.erros.confirmado_checkout);
  const f = t.r.atualizar(t.promotor, 'vis_visitas', id, { confirmado_checkout: true, checkout_lat: -8.8383, checkout_lng: 13.2344, checkout_em: '2000-01-01T00:00:00Z', status: 'CANCELADA' });
  assert.equal(f.status, 'CHECKOUT_FEITO');
  assert.notEqual(f.checkout_em, '2000-01-01T00:00:00Z');
  assert.equal(f.distancia_checkout_m, 0);
  assert.ok(erroDe(() => t.r.atualizar(t.promotor, 'vis_visitas', id, { confirmado_checkout: true })).detalhes.erros.status);
  t.fechar();
});

test('trava: sem módulo ativo ou sem vínculo executor não há check-in', () => {
  const t = cenario();
  t.comPonto();
  t.r.atualizar(t.gestor1, 'vis_membros', String(t.membro.id), { papel: 'VISUALIZADOR' });
  assert.ok(erroDe(() => t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id })).detalhes.erros.loja_id);
  t.r.atualizar(t.gestor1, 'vis_membros', String(t.membro.id), { papel: 'MERCHANDISER' });
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(t.config.id), { ativo: false });
  assert.ok(erroDe(() => t.r.criar(t.promotor, 'vis_visitas', { loja_id: t.loja.id })).detalhes.erros.loja_id);
  t.fechar();
});
