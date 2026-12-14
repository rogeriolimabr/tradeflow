// Preços por loja (PrecoLojaCampo) e pedidos de reposição (PedidoReposicaoLoja) do Base44: uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { errosPrecoLoja, erroQuantidadePedido, erroDecidirReposicao } from '../src/modulos/campo/estoque-loja.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: preços não negativos, quantidade > 0, decisão só da supervisão e só aberto', () => {
  assert.ok(errosPrecoLoja({ precoNosso: -1, precoConcorrente: 0, origem: 'confirmado' }).preco_nosso);
  assert.ok(errosPrecoLoja({ precoNosso: 1, precoConcorrente: null, origem: 'outra' }).origem);
  assert.deepEqual(errosPrecoLoja({ precoNosso: 1500, precoConcorrente: 1400, origem: 'editado' }), {});
  assert.ok(erroQuantidadePedido(0));
  assert.equal(erroQuantidadePedido(3), null);
  assert.equal(erroDecidirReposicao({ veEquipa: false, estado: 'ABERTO' })?.status, 403);
  assert.equal(erroDecidirReposicao({ veEquipa: true, estado: 'ATENDIDO' })?.status, 409);
  assert.equal(erroDecidirReposicao({ veEquipa: true, estado: 'ABERTO' }), null);
});

test('trava: preço único por ação+loja+produto, com autor e hora do servidor', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const p = t.registros.criar(t.gestor1, 'precos_loja_campo', { acao_id: acao.id, loja: ' Kero ', produto_id: 'p1', produto_nome: 'Cowbell', preco_nosso: 1500, atualizado_por_nome: 'X' });
    assert.equal(p.loja, 'Kero');
    assert.ok(p.atualizado_por_nome && p.atualizado_por_nome !== 'X');
    assert.ok(p.atualizado_por_em && p.data);
    assert.equal(p.origem, 'confirmado');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'precos_loja_campo', { acao_id: acao.id, loja: 'Kero', produto_id: 'p1', preco_nosso: 1 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'precos_loja_campo', { acao_id: acao.id, loja: 'Kero', produto_id: 'p2', preco_nosso: -5 })).detalhes?.erros?.preco_nosso);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'precos_loja_campo', String(p.id), { loja: 'Outra' })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'precos_loja_campo', String(p.id), { preco_nosso: 1600, origem: 'editado' }).preco_nosso, 1600);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'precos_loja_campo', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pedido de reposição nasce aberto, só a supervisão decide, uma só vez', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const r = t.registros.criar(t.gestor1, 'pedidos_reposicao_loja', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'Cowbell', quantidade: 12, status: 'ATENDIDO', acao_nome: 'X' });
    assert.equal(r.status, 'ABERTO');
    assert.equal(r.acao_nome, 'Natal Kero');
    assert.equal(r.unidade, 'UN');
    assert.ok(r.solicitado_por_nome && r.data);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pedidos_reposicao_loja', { acao_id: acao.id, ponto: 'Kero', produto_nome: 'C', quantidade: 0 })).detalhes?.erros?.quantidade);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pedidos_reposicao_loja', { acao_id: 'nao-existe', ponto: 'Kero', produto_nome: 'C', quantidade: 1 })).detalhes?.erros?.acao_id);
    const ok = t.registros.executarAcao(t.gestor1, 'pedidos_reposicao_loja', String(r.id), 'atender') as { status?: string; atendido_por_nome?: string; atendido_em?: string };
    assert.equal(ok.status, 'ATENDIDO');
    assert.ok(ok.atendido_por_nome && ok.atendido_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_reposicao_loja', String(r.id), 'cancelar')).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_reposicao_loja', String(r.id), { quantidade: 99 })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pedidos_reposicao_loja', String(r.id))).status >= 400);
  } finally { t.fechar(); }
});
