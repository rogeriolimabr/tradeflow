// Contagens de stock da loja (ContagemStockCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroCorrigirContagem, erroQuantidadeContada, motivoDaContagem, motivoDoLote, reposicaoSugerida, estadoLinhaProduto, participacaoLoja } from '../src/modulos/campo/estoque-loja.ts';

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
