// Visibilidade PDV: ativação por empresa e vínculos (Vis_ConfigEmpresa, Vis_Membro, visDefinirAtivacao): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { podeAdministrarVis, podeFazerCheckinVis, podeGerirVis, vinculoVisAtivo } from '../src/modulos/campo/visibilidade.ts';

const novo = (t: ReturnType<typeof ambiente>, email: string) => String(t.registros.criar(t.admin, 'usuarios', { nome: 'Pessoa', email, papel: 'promotor', empresa_id: t.emp1.id }).id);

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regra pura: vínculo ativo, gestão e administração', () => {
  const g = { ativo: true, papel: 'GESTOR' }, s = { ativo: true, papel: 'SUPERVISOR' }, m = { ativo: true, papel: 'MERCHANDISER' };
  assert.equal(vinculoVisAtivo(null), false);
  assert.equal(vinculoVisAtivo({ ativo: false, papel: 'GESTOR' }), false);
  assert.equal(vinculoVisAtivo({ ativo: true, papel: '' }), false);
  assert.equal(podeGerirVis(g) && podeGerirVis(s), true);
  assert.equal(podeGerirVis(m), false);
  assert.equal(podeAdministrarVis(g), true);
  assert.equal(podeAdministrarVis(s), false);
  assert.equal(podeAdministrarVis(m, true), true);
  assert.equal(podeAdministrarVis({ ativo: false, papel: 'GESTOR' }, true), false);
  assert.equal(podeFazerCheckinVis(s) && podeFazerCheckinVis(m), true);
  assert.equal(podeFazerCheckinVis({ ativo: true, papel: 'VISUALIZADOR' }), false);
});

test('trava: a configuração nasce desligada e quem liga/desliga e quando vêm do servidor', () => {
  const t = ambiente();
  const c = t.registros.criar(t.gestor1, 'vis_config_empresa', {});
  assert.equal(c.ativo, false);
  const on = t.registros.atualizar(t.gestor1, 'vis_config_empresa', String(c.id), { ativo: true, ativado_por: 'outro', desativado_em: '2000-01-01T00:00:00Z' });
  assert.equal(on.ativado_por, t.gestor1.id);
  assert.ok(on.ativado_em);
  assert.notEqual(on.desativado_em, '2000-01-01T00:00:00Z');
  const off = t.registros.atualizar(t.gestor1, 'vis_config_empresa', String(c.id), { ativo: false });
  assert.equal(off.desativado_por, t.gestor1.id);
  assert.ok(off.desativado_em);
  t.fechar();
});

test('trava: uma só configuração por empresa; o promotor não a altera', () => {
  const t = ambiente();
  const c = t.registros.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'vis_config_empresa', {})).detalhes.erros.ativo);
  assert.throws(() => t.registros.atualizar(t.promotor1, 'vis_config_empresa', String(c.id), { ativo: false }));
  t.fechar();
});

test('trava: só se concede vínculo com o módulo ativo e um vínculo por pessoa', () => {
  const t = ambiente();
  const pid = novo(t, 'p@x.ao');
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'vis_membros', { usuario_id: pid, papel: 'MERCHANDISER' })).detalhes.erros.ativo);
  t.registros.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  const m = t.registros.criar(t.gestor1, 'vis_membros', { usuario_id: pid, papel: 'MERCHANDISER', concedido_por: 'x' });
  assert.equal(m.concedido_por, t.gestor1.id);
  assert.ok(m.concedido_em);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'vis_membros', { usuario_id: pid, papel: 'SUPERVISOR' })).detalhes.erros.usuario_id);
  t.fechar();
});

test('trava: revogar desativa e regista quem e quando; não se troca a pessoa nem o papel é livre', () => {
  const t = ambiente();
  t.registros.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  const pid = novo(t, 'q@x.ao');
  const m = t.registros.criar(t.gestor1, 'vis_membros', { usuario_id: pid, papel: 'EXECUTOR' });
  const r = t.registros.atualizar(t.gestor1, 'vis_membros', String(m.id), { ativo: false, revogado_por: 'x' });
  assert.equal(r.revogado_por, t.gestor1.id);
  assert.ok(r.revogado_em);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'vis_membros', String(m.id), { usuario_id: novo(t, 'o@x.ao') })).detalhes.erros.usuario_id);
  const re = t.registros.atualizar(t.gestor1, 'vis_membros', String(m.id), { ativo: true });
  assert.equal(re.revogado_em, null);
  t.fechar();
});
