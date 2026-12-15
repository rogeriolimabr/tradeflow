// Contagens de stock da loja (ContagemStockCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroCorrigirContagem, erroQuantidadeContada, motivoDaContagem, motivoDoLote, motivosDoLote, erroConfirmarZero, buildEstoqueAcao, reposicaoSugerida, estadoLinhaProduto, participacaoLoja } from '../src/modulos/campo/estoque-loja.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: inteiro, decimal, lote a zero, correção no dia, reposição e participação', () => {
  assert.ok(erroQuantidadeContada(-1));
  assert.ok(erroQuantidadeContada(null));
  assert.equal(erroQuantidadeContada(0), null);
  assert.equal(motivoDaContagem(12), null);
  assert.equal(motivoDaContagem(56.6), 'DECIMAL');
  assert.equal(motivoDoLote([0, 0, 0]), 'ZERO');
  assert.equal(motivoDoLote([0, 3]), null);
  assert.equal(motivoDoLote([2, 1.5]), 'DECIMAL');
  assert.equal(motivoDoLote([]), null);
  assert.ok(erroCorrigirContagem({ veEquipa: false, dataContagem: '2026-12-01', hoje: '2026-12-14' }));
  assert.equal(erroCorrigirContagem({ veEquipa: false, dataContagem: '2026-12-14', hoje: '2026-12-14' }), null);
  assert.equal(erroCorrigirContagem({ veEquipa: true, dataContagem: '2026-12-01', hoje: '2026-12-14' }), null);
  assert.deepEqual(reposicaoSugerida({ stock: 0, vendasDia: 0, rutura: false }), { precisa: true, cobertura: 0, sugestao: 6 });
  assert.deepEqual(reposicaoSugerida({ stock: 10, vendasDia: 5, rutura: false }), { precisa: true, cobertura: 2, sugestao: 25 });
  assert.equal(reposicaoSugerida({ stock: 100, vendasDia: 5, rutura: false }).precisa, false);
  assert.equal(estadoLinhaProduto({ lojaLida: false, item: null }), 'nao_verificado');
  assert.equal(estadoLinhaProduto({ lojaLida: true, item: null }), 'nao_listado');
  assert.equal(estadoLinhaProduto({ lojaLida: true, item: { stock: 0, rutura: false } }), 'em_falta');
  assert.equal(estadoLinhaProduto({ lojaLida: true, item: { stock: 4, rutura: false } }), 'OK');
  assert.equal(participacaoLoja(false, []).estado, 'sem_dados');
  assert.deepEqual(participacaoLoja(true, ['OK', 'em_falta']), { estado: 'comprometida', faltam: 1 });
  assert.equal(participacaoLoja(true, ['OK']).estado, 'completa');
});

test('trava: decimal fica a confirmar, dados do servidor, não muda ação nem se arquiva', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const c = t.registros.criar(t.gestor1, 'contagens_stock_campo', { acao_id: acao.id, colaborador_id: ana.id, loja_nome: ' Kero Talatona ', produto: ' Cowbell 350g ', quantidade: 24, a_confirmar: true, promotora_nome: 'X', data: '2020-01-01' });
    assert.equal(c.a_confirmar, false);
    assert.equal(c.acao_nome, 'Natal Kero');
    assert.equal(c.promotora_nome, 'Ana');
    assert.equal(c.produto, 'Cowbell 350g');
    assert.equal(c.loja_nome, 'Kero Talatona');
    assert.notEqual(c.data, '2020-01-01');
    assert.ok(c.hora);
    const d = t.registros.criar(t.gestor1, 'contagens_stock_campo', { acao_id: acao.id, colaborador_id: ana.id, loja_nome: 'Kero', produto: 'Cowbell', quantidade: 56.6 });
    assert.equal(d.a_confirmar, true);
    assert.equal(d.a_confirmar_motivo, 'DECIMAL');
    const corr = t.registros.atualizar(t.gestor1, 'contagens_stock_campo', String(d.id), { quantidade: 56 });
    assert.equal(corr.a_confirmar, false);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'contagens_stock_campo', { acao_id: acao.id, colaborador_id: ana.id, loja_nome: 'Kero', produto: 'X', quantidade: -2 })).detalhes?.erros?.quantidade);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'contagens_stock_campo', { acao_id: 'nao-existe', colaborador_id: ana.id, loja_nome: 'Kero', produto: 'X', quantidade: 1 })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'contagens_stock_campo', String(c.id), { acao_id: 'outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'contagens_stock_campo', String(c.id))).status >= 400);
  } finally { t.fechar(); }
});

test('lote a zero: todas ficam a confirmar (ZERO), só a supervisão confirma; consolidação ignora as a confirmar', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const nova = (loja: string, produto: string, quantidade: number) => t.registros.criar(t.gestor1, 'contagens_stock_campo', { acao_id: acao.id, colaborador_id: ana.id, loja_nome: loja, produto, quantidade });
    const a = nova('Kero', 'Cowbell', 0);
    const b = nova('Kero', 'Leite', 0);
    assert.equal(a.a_confirmar, false);
    const r = t.registros.executarAcao(t.gestor1, 'contagens_stock_campo', String(a.id), 'avaliar_lote');
    assert.ok(r);
    const a2 = t.registros.obterNoEscopo(t.gestor1, 'contagens_stock_campo', String(a.id));
    const b2 = t.registros.obterNoEscopo(t.gestor1, 'contagens_stock_campo', String(b.id));
    assert.equal(a2.a_confirmar_motivo, 'ZERO');
    assert.equal(b2.a_confirmar, true);
    assert.ok(erroDe(() => t.registros.executarAcao(t.promotor1, 'contagens_stock_campo', String(a.id), 'confirmar_zero')).status >= 400);
    t.registros.executarAcao(t.gestor1, 'contagens_stock_campo', String(a.id), 'confirmar_zero');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'contagens_stock_campo', String(a.id)).a_confirmar, false);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'contagens_stock_campo', String(a.id), 'confirmar_zero')).status >= 400);
    // #250: avaliar o lote outra vez não desfaz a confirmação e fica registado quem confirmou
    t.registros.executarAcao(t.gestor1, 'contagens_stock_campo', String(a.id), 'avaliar_lote');
    const a3 = t.registros.obterNoEscopo(t.gestor1, 'contagens_stock_campo', String(a.id));
    assert.equal(a3.a_confirmar, false);
    assert.ok(a3.zero_confirmado_em);
    assert.ok(a3.zero_confirmado_por);
  } finally { t.fechar(); }
});

test('regras puras: motivosDoLote, erroConfirmarZero e buildEstoqueAcao', () => {
  assert.deepEqual(motivosDoLote([{ id: 'a', quantidade: 0 }, { id: 'b', quantidade: 0 }]), { a: 'ZERO', b: 'ZERO' });
  assert.deepEqual(motivosDoLote([{ id: 'a', quantidade: 0 }, { id: 'b', quantidade: 2.5 }]), { a: null, b: 'DECIMAL' });
  assert.equal(erroConfirmarZero({ veEquipa: false, motivo: 'ZERO' })?.status, 403);
  assert.equal(erroConfirmarZero({ veEquipa: true, motivo: 'DECIMAL' })?.status, 409);
  assert.equal(erroConfirmarZero({ veEquipa: true, motivo: 'ZERO' }), null);
  const r = buildEstoqueAcao([
    { loja_nome: 'Kero', produto: 'A', quantidade: 5, a_confirmar: false, data: '2026-12-13', hora: '10:00' },
    { loja_nome: 'Kero', produto: 'A', quantidade: 8, a_confirmar: false, data: '2026-12-14', hora: '09:00' },
    { loja_nome: 'Kero', produto: 'B', quantidade: 2.5, a_confirmar: true, data: '2026-12-14', hora: '09:01' },
    { loja_nome: 'Shoprite', produto: 'A', quantidade: 3, a_confirmar: false, data: '2026-12-14', hora: '11:00' },
  ]);
  assert.equal(r.totalUnidades, 11);
  assert.equal(r.aConfirmar, 1);
  assert.equal(r.lojas[0]?.loja, 'Kero');
  assert.equal(r.lojas[0]?.totalUnidades, 8);
});
