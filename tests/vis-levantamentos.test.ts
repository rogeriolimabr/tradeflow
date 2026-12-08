// Levantamentos de visibilidade (Vis_ProdutoLevantamento e visSalvarProdutoLevantamento do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroLevantamento } from '../src/modulos/campo/visibilidade.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const hoje = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

function cenario(produtosAtivo = true) {
  const t = ambiente();
  const r = t.registros;
  const loja = r.criar(t.gestor1, 'lojas', { nome: 'Loja Lev', latitude: -8.8383, longitude: 13.2344 });
  const col = r.criar(t.gestor1, 'colaboradores', { nome: 'Merch', funcao: 'PROMOTOR' });
  const usr = r.criar(t.admin, 'usuarios', { nome: 'Merch', email: 'merch@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const promotor = { ...t.promotor1, id: String(usr.id), colaborador_id: col.id };
  r.criar(t.gestor1, 'vis_config_empresa', { ativo: true, produtos_stock_ativo: produtosAtivo });
  r.criar(t.gestor1, 'vis_membros', { usuario_id: usr.id, papel: 'MERCHANDISER' });
  r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  const visita = r.criar(promotor, 'vis_visitas', { loja_id: loja.id });
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L' });
  const lev = (extra: Record<string, unknown> = {}) => r.criar(promotor, 'vis_levantamentos', { loja_id: loja.id, visita_id: visita.id, nome_produto: 'Óleo Fula 1L', quantidade_prateleira: 6, em_ruptura: false, preco_observado: 1500, frentes: 2, exposicao: 'BOA', ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  return { ...t, r, loja, col, usr, promotor, visita, produto, lev };
}

test('regra pura: nome obrigatório e exposição válida', () => {
  assert.equal(erroLevantamento({ nome: 'Óleo', exposicao: 'MA' }), null);
  assert.equal(erroLevantamento({ nome: 'Óleo', exposicao: undefined }), null);
  assert.equal(erroLevantamento({ nome: '  ', exposicao: 'BOA' })?.campo, 'nome_produto');
  assert.equal(erroLevantamento({ nome: 'Óleo', exposicao: 'EXCELENTE' })?.campo, 'exposicao');
});

test('guarda o levantamento com autor e hora do servidor', () => {
  const t = cenario();
  const l = t.lev({ usuario_id: 'outro', data_hora: '2000-01-01T00:00:00Z' });
  assert.equal(l.usuario_id, t.usr.id);
  assert.notEqual(l.data_hora, '2000-01-01T00:00:00Z');
  assert.equal(l.nome_produto, 'Óleo Fula 1L');
  t.fechar();
});

test('trava: nome do produto e exposição válida', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.lev({ nome_produto: '' })).detalhes.erros.nome_produto);
  assert.ok(erroDe(() => t.lev({ exposicao: 'EXCELENTE' })).detalhes.erros.exposicao);
  t.fechar();
});

test('trava: sem módulo ativo ou sem vínculo executor não se regista', () => {
  const t = cenario();
  const cfg = t.store.todos('vis_config_empresa')[0]!;
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(cfg.id), { ativo: false });
  assert.match(String(erroDe(() => t.lev()).detalhes.erros.visita_id), /Módulo não ativo/);
  t.r.atualizar(t.gestor1, 'vis_config_empresa', String(cfg.id), { ativo: true });
  const vinculo = t.store.todos('vis_membros')[0]!;
  t.r.atualizar(t.gestor1, 'vis_membros', String(vinculo.id), { papel: 'VISUALIZADOR' });
  assert.match(String(erroDe(() => t.lev()).detalhes.erros.visita_id), /Sem permissão/);
  t.fechar();
});

test('trava: com o painel de Produtos e Stock desligado, novos registos são recusados', () => {
  const t = cenario(false);
  assert.match(String(erroDe(() => t.lev()).detalhes.erros.visita_id), /desativado/);
  t.fechar();
});

test('trava: a visita tem de ser do próprio, aberta e da mesma loja', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.lev({ visita_id: 'nao-existe' })).detalhes.erros.visita_id);
  const outra = t.r.criar(t.gestor1, 'lojas', { nome: 'Outra Loja' });
  assert.ok(erroDe(() => t.lev({ loja_id: outra.id })).detalhes.erros.loja_id);
  t.r.atualizar(t.promotor, 'vis_visitas', String(t.visita.id), { confirmado_checkout: true });
  assert.match(String(erroDe(() => t.lev()).detalhes.erros.visita_id), /encerrada/);
  t.fechar();
});

test('trava: o produto, se vier, tem de ser do catálogo; sem produto_id passa', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.lev({ produto_id: 'inexistente' })).detalhes.erros.produto_id);
  assert.equal(t.lev({ produto_id: t.produto.id }).produto_id, t.produto.id);
  assert.ok(t.lev({ nome_produto: 'Produto sem catálogo' }).id);
  t.fechar();
});

test('trava: reenvio com o mesmo operacao_id não duplica', () => {
  const t = cenario();
  t.lev({ operacao_id: 'op_1' });
  assert.ok(erroDe(() => t.lev({ operacao_id: 'op_1' })).status >= 400);
  assert.equal(t.store.todos('vis_levantamentos').length, 1);
  t.fechar();
});

test('trava: ao atualizar, visita, loja e autor não mudam', () => {
  const t = cenario();
  const l = t.lev();
  const a = t.r.atualizar(t.promotor, 'vis_levantamentos', String(l.id), { quantidade_prateleira: 0, em_ruptura: true, visita_id: 'x', usuario_id: 'outro' });
  assert.equal(a.em_ruptura, true);
  assert.equal(a.visita_id, t.visita.id);
  assert.equal(a.usuario_id, t.usr.id);
  t.fechar();
});

test('trava: o promotor só vê os seus levantamentos', () => {
  const t = cenario();
  const meu = t.lev();
  const col2 = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Outro', funcao: 'PROMOTOR' });
  const usr2 = t.r.criar(t.admin, 'usuarios', { nome: 'Outro', email: 'outro@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
  const outro = { ...t.promotor1, id: String(usr2.id), colaborador_id: col2.id };
  t.r.criar(t.gestor1, 'vis_membros', { usuario_id: usr2.id, papel: 'MERCHANDISER' });
  t.r.criar(t.gestor1, 'ponto', { data: hoje(), colaborador_id: col2.id, tipo: 'NORMAL', entrada_em: new Date().toISOString() });
  const visita2 = t.r.criar(outro, 'vis_visitas', { loja_id: t.loja.id });
  t.r.criar(outro, 'vis_levantamentos', { loja_id: t.loja.id, visita_id: visita2.id, nome_produto: 'Alheio' });
  assert.equal(t.r.listar(t.gestor1, 'vis_levantamentos', {}).itens.length, 2);
  const ids = t.r.listar(t.promotor, 'vis_levantamentos', {}).itens.map((i: { id: unknown }) => i.id); // tipo-unknown: dados de teste de qualquer tipo
  assert.deepEqual(ids, [meu.id]);
  t.fechar();
});
