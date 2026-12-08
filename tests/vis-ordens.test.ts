// Ordens de visibilidade (Vis_Ordem e visConcluirOrdem do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroConclusaoOrdem, falhaAcessoVis } from '../src/modulos/campo/visibilidade.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const hoje = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const loja = r.criar(t.gestor1, 'lojas', { nome: 'Loja Ordem', latitude: -8.8383, longitude: 13.2344 });
  const col = r.criar(t.gestor1, 'colaboradores', { nome: 'Merch', funcao: 'PROMOTOR' });
  const usr = r.criar(t.admin, 'usuarios', { nome: 'Merch', email: 'merch@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const promotor = { ...t.promotor1, id: String(usr.id), colaborador_id: col.id };
  r.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  r.criar(t.gestor1, 'vis_membros', { usuario_id: usr.id, papel: 'MERCHANDISER' });
  r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  const visita = r.criar(promotor, 'vis_visitas', { loja_id: loja.id });
  const ordem = r.criar(t.gestor1, 'vis_ordens', { loja_id: loja.id, tipo_trabalho: 'APLICAR', material: 'Display', quantidade: 2, responsavel_id: usr.id });
  const concluir = (extra: Record<string, unknown> = {}) => r.atualizar(promotor, 'vis_ordens', String(ordem.id), { estado: 'FEITA', visita_id: visita.id, confirmado_conclusao: true, observacao_conclusao: 'Display montado', ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  return { ...t, r, loja, col, usr, promotor, visita, ordem, concluir };
}

test('regra pura: validação da conclusão e acesso ao módulo', () => {
  const base = { estado: 'FEITA', motivo: '', observacao: 'ok', confirmado: true, temFoto: false };
  assert.equal(erroConclusaoOrdem(base), null);
  assert.equal(erroConclusaoOrdem({ ...base, estado: 'PENDENTE' })?.campo, 'estado');
  assert.equal(erroConclusaoOrdem({ ...base, estado: 'NAO_FEITA' })?.campo, 'motivo');
  assert.equal(erroConclusaoOrdem({ ...base, estado: 'NAO_FEITA', motivo: 'Loja fechada', observacao: '' }), null);
  assert.equal(erroConclusaoOrdem({ ...base, confirmado: false })?.campo, 'confirmado_conclusao');
  assert.equal(erroConclusaoOrdem({ ...base, observacao: '  ' })?.campo, 'observacao_conclusao');
  assert.equal(erroConclusaoOrdem({ ...base, observacao: '', temFoto: true }), null);
  assert.equal(falhaAcessoVis([], []), 'modulo');
  assert.equal(falhaAcessoVis([{ ativo: false }], []), 'modulo');
  assert.equal(falhaAcessoVis([{ ativo: true }], []), 'permissao');
  assert.equal(falhaAcessoVis([{ ativo: true }], [{ ativo: true, papel: 'MERCHANDISER' }]), null);
});

test('trava: a ordem nasce PENDENTE e sem dados de conclusão; o promotor não cria', () => {
  const t = cenario();
  const o = t.r.criar(t.gestor1, 'vis_ordens', { loja_id: t.loja.id, tipo_trabalho: 'MEDIR', estado: 'FEITA', concluido_em: '2000-01-01T00:00:00Z', confirmado_por_id: 'x', motivo: 'x' });
  assert.equal(o.estado, 'PENDENTE');
  assert.equal(o.concluido_em ?? null, null);
  assert.equal(o.confirmado_por_id ?? null, null);
  assert.throws(() => t.r.criar(t.promotor, 'vis_ordens', { loja_id: t.loja.id, tipo_trabalho: 'MEDIR' }));
  t.fechar();
});

test('trava: concluir como feita exige confirmação explícita e descrição ou foto', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.concluir({ confirmado_conclusao: false })).detalhes.erros.confirmado_conclusao);
  assert.ok(erroDe(() => t.concluir({ observacao_conclusao: '' })).detalhes.erros.observacao_conclusao);
  t.fechar();
});

test('trava: não feita exige motivo', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.concluir({ estado: 'NAO_FEITA', observacao_conclusao: '' })).detalhes.erros.motivo);
  const f = t.concluir({ estado: 'NAO_FEITA', motivo: 'Loja fechada', observacao_conclusao: '' });
  assert.equal(f.estado, 'NAO_FEITA');
  assert.equal(f.motivo, 'Loja fechada');
  t.fechar();
});

test('trava: quem, quando e declaração vêm do servidor e o motivo some se foi feita', () => {
  const t = cenario();
  const f = t.concluir({ motivo: 'lixo', concluido_em: '2000-01-01T00:00:00Z', confirmado_por_id: 'outro', confirmacao_declaracao: 'falsa' });
  assert.equal(f.estado, 'FEITA');
  assert.equal(f.confirmado_por_id, t.usr.id);
  assert.notEqual(f.concluido_em, '2000-01-01T00:00:00Z');
  assert.ok(f.confirmado_em);
  assert.match(String(f.confirmacao_declaracao), /conferi as informações/);
  assert.equal(f.motivo ?? null, null);
  t.fechar();
});

test('trava: só o responsável atribuído conclui', () => {
  const t = cenario();
  const outro = { ...t.promotor, id: 'outra-pessoa' };
  assert.throws(() => t.r.atualizar(outro, 'vis_ordens', String(t.ordem.id), { estado: 'FEITA' }));
  const gestao = erroDe(() => t.r.atualizar(t.gestor1, 'vis_ordens', String(t.ordem.id), { estado: 'FEITA', visita_id: t.visita.id, confirmado_conclusao: true, observacao_conclusao: 'x' }));
  assert.match(String(gestao.detalhes.erros.estado), /outro profissional|permissão/i);
  t.fechar();
});

test('trava: a conclusão é única', () => {
  const t = cenario();
  t.concluir();
  assert.ok(erroDe(() => t.concluir()).detalhes.erros.estado);
  t.fechar();
});

test('trava: a visita tem de ser do próprio e continuar aberta', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.concluir({ visita_id: 'nao-existe' })).detalhes.erros.visita_id);
  t.r.atualizar(t.promotor, 'vis_visitas', String(t.visita.id), { confirmado_checkout: true });
  assert.match(String(erroDe(() => t.concluir()).detalhes.erros.visita_id), /encerrada/);
  t.fechar();
});

test('trava: sem módulo ativo não se conclui', () => {
  const t = cenario();
  const cfg = t.store.todos('vis_config_empresa')[0]!;
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(cfg.id), { ativo: false });
  assert.match(String(erroDe(() => t.concluir()).detalhes.erros.estado), /Módulo não ativo/);
  t.fechar();
});

test('trava: o promotor só vê as ordens que lhe foram atribuídas', () => {
  const t = cenario();
  t.r.criar(t.gestor1, 'vis_ordens', { loja_id: t.loja.id, tipo_trabalho: 'REMOVER' });
  const ids = t.r.listar(t.promotor, 'vis_ordens', {}).itens.map((i: { id: unknown }) => i.id); // tipo-unknown: dados de teste de qualquer tipo
  assert.deepEqual(ids, [t.ordem.id]);
  t.fechar();
});
