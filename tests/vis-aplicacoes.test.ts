// Aplicações de material (Vis_Aplicacao e visSalvarAplicacao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroAplicacao, evidenciaForaDoPrazo } from '../src/modulos/campo/visibilidade.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const hoje = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const loja = r.criar(t.gestor1, 'lojas', { nome: 'Loja Lev', latitude: -8.8383, longitude: 13.2344 });
  const col = r.criar(t.gestor1, 'colaboradores', { nome: 'Merch', funcao: 'PROMOTOR' });
  const usr = r.criar(t.admin, 'usuarios', { nome: 'Merch', email: 'merch@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const promotor = { ...t.promotor1, id: String(usr.id), colaborador_id: col.id };
  r.criar(t.gestor1, 'vis_config_empresa', { ativo: true });
  r.criar(t.gestor1, 'vis_membros', { usuario_id: usr.id, papel: 'MERCHANDISER' });
  r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  const visita = r.criar(promotor, 'vis_visitas', { loja_id: loja.id });
  const FOTO = 'https://exemplo.ao/antes.jpg';
  const apl = (extra: Record<string, unknown> = {}) => r.criar(promotor, 'vis_aplicacoes', { loja_id: loja.id, visita_id: visita.id, tipo: 'DISPLAY', marca: 'Fula', quantidade: 2, foto_antes: FOTO, ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  return { ...t, r, loja, col, usr, promotor, visita, apl };
}

test('regra pura: tipo, quantidade e foto', () => {
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: 3, temFoto: true }), null);
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: undefined, temFoto: true }), null);
  assert.equal(erroAplicacao({ tipo: 'POSTER', quantidade: 1, temFoto: true })?.campo, 'tipo');
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: 0, temFoto: true })?.campo, 'quantidade');
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: 10001, temFoto: true })?.campo, 'quantidade');
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: 1.5, temFoto: true })?.campo, 'quantidade');
  assert.equal(erroAplicacao({ tipo: 'DISPLAY', quantidade: 1, temFoto: false })?.campo, 'foto_depois');
});

test('regra pura: prazo de 72 h após o check-out', () => {
  const agora = Date.parse('2026-12-08T12:00:00Z');
  assert.equal(evidenciaForaDoPrazo('', agora), false);
  assert.equal(evidenciaForaDoPrazo('2026-12-06T13:00:00Z', agora), false);
  assert.equal(evidenciaForaDoPrazo('2026-12-05T11:00:00Z', agora), true);
});

test('guarda a aplicação com autor e hora do servidor', () => {
  const t = cenario();
  const a = t.apl({ usuario_id: 'outro', data_hora: '2000-01-01T00:00:00Z' });
  assert.equal(a.usuario_id, t.usr.id);
  assert.notEqual(a.data_hora, '2000-01-01T00:00:00Z');
  assert.equal(a.quantidade, 2);
  t.fechar();
});

test('trava: tipo, quantidade e fotografia obrigatória', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.apl({ tipo: 'POSTER' })).detalhes.erros.tipo);
  assert.ok(erroDe(() => t.apl({ quantidade: 0 })).detalhes.erros.quantidade);
  assert.ok(erroDe(() => t.apl({ foto_antes: null })).detalhes.erros.foto_depois);
  t.fechar();
});

test('trava: sem módulo ativo ou sem vínculo executor não se regista', () => {
  const t = cenario();
  const cfg = t.store.todos('vis_config_empresa')[0]!;
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(cfg.id), { ativo: false });
  assert.match(String(erroDe(() => t.apl()).detalhes.erros.visita_id), /Módulo não ativo/);
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(cfg.id), { ativo: true });
  const vinculo = t.store.todos('vis_membros')[0]!;
  t.r.atualizar(t.gestor1, 'vis_membros', String(vinculo.id), { papel: 'VISUALIZADOR' });
  assert.match(String(erroDe(() => t.apl()).detalhes.erros.visita_id), /Sem permissão/);
  t.fechar();
});

test('trava: a visita tem de ser do próprio e da mesma loja', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.apl({ visita_id: 'nao-existe' })).detalhes.erros.visita_id);
  const outra = t.r.criar(t.gestor1, 'lojas', { nome: 'Outra Loja' });
  assert.ok(erroDe(() => t.apl({ loja_id: outra.id })).detalhes.erros.visita_id);
  t.fechar();
});

test('visita encerrada ainda aceita evidência dentro das 72 h', () => {
  const t = cenario();
  t.r.atualizar(t.promotor, 'vis_visitas', String(t.visita.id), { confirmado_checkout: true });
  assert.ok(t.apl({ operacao_id: 'op_tarde' }).id);
  t.fechar();
});

test('trava: a ação, se vier, tem de estar ativa e ser da empresa', () => {
  const t = cenario();
  const rascunho = t.r.criar(t.gestor1, 'acoes_campo', { nome: 'Ação A', data_inicio: hoje(), data_fim: hoje(), status: 'rascunho' });
  assert.ok(erroDe(() => t.apl({ acao_id: rascunho.id })).detalhes.erros.acao_id);
  assert.ok(erroDe(() => t.apl({ acao_id: 'inexistente' })).detalhes.erros.acao_id);
  const ativa = t.r.criar(t.gestor1, 'acoes_campo', { nome: 'Ação B', data_inicio: hoje(), data_fim: hoje(), status: 'ativa' });
  assert.equal(t.apl({ acao_id: ativa.id }).acao_id, ativa.id);
  t.fechar();
});

test('trava: reenvio com o mesmo operacao_id não duplica', () => {
  const t = cenario();
  t.apl({ operacao_id: 'op_1' });
  assert.ok(erroDe(() => t.apl({ operacao_id: 'op_1' })).status >= 400);
  assert.equal(t.store.todos('vis_aplicacoes').length, 1);
  t.fechar();
});

test('trava: a segunda foto só preenche o campo vazio; o resto não muda', () => {
  const t = cenario();
  const a = t.apl({ operacao_id: 'op_2' });
  const b = t.r.atualizar(t.promotor, 'vis_aplicacoes', String(a.id), { foto_antes: 'https://exemplo.ao/trocada.jpg', foto_depois: 'https://exemplo.ao/depois.jpg', quantidade: 99, tipo: 'CARTAZ', usuario_id: 'outro' });
  assert.equal(b.foto_antes, 'https://exemplo.ao/antes.jpg');
  assert.equal(b.foto_depois, 'https://exemplo.ao/depois.jpg');
  assert.equal(b.quantidade, 2);
  assert.equal(b.tipo, 'DISPLAY');
  assert.equal(b.usuario_id, t.usr.id);
  t.fechar();
});

test('trava: o promotor só vê as suas aplicações', () => {
  const t = cenario();
  const minha = t.apl();
  const col2 = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Outro', funcao: 'PROMOTOR' });
  const usr2 = t.r.criar(t.admin, 'usuarios', { nome: 'Outro', email: 'outro@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const outro = { ...t.promotor1, id: String(usr2.id), colaborador_id: col2.id };
  t.r.criar(t.gestor1, 'vis_membros', { usuario_id: usr2.id, papel: 'MERCHANDISER' });
  t.r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col2.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  const visita2 = t.r.criar(outro, 'vis_visitas', { loja_id: t.loja.id });
  t.r.criar(outro, 'vis_aplicacoes', { loja_id: t.loja.id, visita_id: visita2.id, tipo: 'CARTAZ', foto_depois: 'https://exemplo.ao/x.jpg' });
  assert.equal(t.r.listar(t.gestor1, 'vis_aplicacoes', {}).itens.length, 2);
  const ids = t.r.listar(t.promotor, 'vis_aplicacoes', {}).itens.map((i: { id: unknown }) => i.id); // tipo-unknown: dados de teste de qualquer tipo
  assert.deepEqual(ids, [minha.id]);
  t.fechar();
});

test('trava: material do catálogo tem de existir, ser da empresa e estar ativo', () => {
  const t = cenario();
  const m = t.r.criar(t.gestor1, 'vis_materiais', { codigo: 'DISP-02', nome: 'Display grande' });
  assert.equal(t.apl({ material_id: m.id }).material_id, m.id);
  assert.ok(erroDe(() => t.apl({ material_id: 'inexistente' })).detalhes.erros.material_id);
  t.r.atualizar(t.gestor1, 'vis_materiais', String(m.id), { ativo: false });
  assert.match(String(erroDe(() => t.apl({ material_id: m.id })).detalhes.erros.material_id), /não autorizado/);
  t.fechar();
});
