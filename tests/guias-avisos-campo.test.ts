// Avisos, exposições de guias e registo de erros do campo (AvisoCampo / ExposicaoGuiaCampo / SystemErrorLogCampo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { decidirExposicao, erroPeriodoAviso, semanaDeLuanda } from '../src/modulos/campo/guias-avisos.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: período do aviso, semana de Luanda e decisão da exposição', () => {
  assert.equal(erroPeriodoAviso('2026-12-01', '2026-12-10'), null);
  assert.equal(erroPeriodoAviso(null, '2026-12-10'), null);
  assert.ok(erroPeriodoAviso('2026-12-10', '2026-12-01'));
  assert.equal(semanaDeLuanda(new Date('2026-12-14T10:00:00Z')), '2026-12-14');
  assert.equal(semanaDeLuanda(new Date('2026-12-20T10:00:00Z')), '2026-12-14');
  assert.equal(semanaDeLuanda(new Date('2026-12-13T23:30:00Z')), '2026-12-14');
  const agora = new Date('2026-12-14T10:00:00Z');
  assert.equal(decidirExposicao('AUTO', 0, null, agora), 'REGISTAR');
  assert.equal(decidirExposicao('AUTO', 2, null, agora), 'LIMITE');
  assert.equal(decidirExposicao('AUTO', 1, '2026-12-14T09:55:00Z', agora), 'DUPLICADA');
  assert.equal(decidirExposicao('AUTO', 1, '2026-12-14T09:40:00Z', agora), 'REGISTAR');
  assert.equal(decidirExposicao('MANUAL', 5, '2026-12-14T09:59:00Z', agora), 'REGISTAR');
});

test('trava: aviso com título, mensagem e período válidos; autor do servidor; desativa-se, não se apaga; promotor só lê', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avisos_campo', { titulo: ' ', mensagem: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avisos_campo', { titulo: 'A', mensagem: ' ' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avisos_campo', { titulo: 'A', mensagem: 'x', tipo: 'xpto' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avisos_campo', { titulo: 'A', mensagem: 'x', exibe_de: '2026-12-10', exibe_ate: '2026-12-01' })).detalhes?.erros?.exibe_ate);
    const gestor = { ...t.gestor1, email: 'g1@x.ao' };
    const a = t.registros.criar(gestor, 'avisos_campo', { titulo: ' Fecho ', mensagem: 'Ação termina', criado_por_nome: 'Falso', criado_por_email: 'falso@x.ao' });
    assert.equal(a.titulo, 'Fecho'); assert.equal(a.criado_por_nome, 'Gestor 1'); assert.equal(a.criado_por_email, 'g1@x.ao'); assert.equal(a.ativo, true);
    assert.equal(t.registros.atualizar(gestor, 'avisos_campo', a.id, { criado_por_nome: 'Outro' }).criado_por_nome, 'Gestor 1');
    assert.equal(t.registros.atualizar(gestor, 'avisos_campo', a.id, { ativo: false }).ativo, false);
    assert.ok(erroDe(() => t.registros.arquivar(gestor, 'avisos_campo', a.id)).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'avisos_campo', { titulo: 'B', mensagem: 'y' })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'avisos_campo', {}).itens?.length, 1);
  } finally { t.fechar(); }
});

test('trava: exposição automática no máximo 2 por semana e por item, sem repetir em 10 minutos; manual não conta', () => {
  const t = ambiente();
  try {
    const p = { ...t.promotor1, email: 'p1@x.ao' };
    const e1 = t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'guia-preencher', item_titulo: 'Guia', user_id: 'outro', semana_iso: '2020-01-06', origem: 'AUTO' });
    assert.equal(e1.user_id, 'u-p1'); assert.equal(e1.email, 'p1@x.ao'); assert.equal(e1.semana_iso, semanaDeLuanda());
    assert.equal(erroDe(() => t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'guia-preencher' })).status, 409);
    // recuar a 1.ª para fora da janela de 10 minutos
    const antiga = new Date(Date.now() - 3600000).toISOString();
    t.store.substituir('exposicoes_guia_campo', { ...t.store.obter('exposicoes_guia_campo', e1.id)!, data_hora: antiga });
    t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'guia-preencher' });
    assert.equal(erroDe(() => t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'guia-preencher' })).status, 409);
    assert.ok(t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'guia-preencher', origem: 'MANUAL' }));
    assert.ok(t.registros.criar(p, 'exposicoes_guia_campo', { item_id: 'outro-item' }));
    assert.ok(erroDe(() => t.registros.atualizar(p, 'exposicoes_guia_campo', e1.id, { item_id: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'exposicoes_guia_campo', e1.id)).status >= 400);
    assert.equal(t.registros.listar({ ...p, id: 'u-p2' }, 'exposicoes_guia_campo', {}).itens?.length ?? 0, 0);
  } finally { t.fechar(); }
});

test('trava: erro do campo registado por qualquer perfil, textos cortados, só a gestão lê e resolve', () => {
  const t = ambiente();
  try {
    const p = { ...t.promotor1, email: 'p1@x.ao' };
    assert.ok(erroDe(() => t.registros.criar(p, 'erros_sistema_campo', { mensagem: ' ' })).status >= 400);
    const e = t.registros.criar(p, 'erros_sistema_campo', { mensagem: 'x'.repeat(1500), modulo: 'gps', codigo_http: 500, user_id: 'falso', resolvido: true });
    assert.equal(String(e.mensagem).length, 1000); assert.equal(e.user_id, 'u-p1'); assert.equal(e.email, 'p1@x.ao'); assert.ok(e.data_hora); assert.equal(e.resolvido, false);
    assert.ok(erroDe(() => t.registros.listar(p, 'erros_sistema_campo', {})).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(p, 'erros_sistema_campo', e.id, { resolvido: true })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'erros_sistema_campo', e.id, { mensagem: 'outra' })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'erros_sistema_campo', e.id, { resolvido: true }).resolvido, true);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'erros_sistema_campo', e.id)).status >= 400);
  } finally { t.fechar(); }
});
