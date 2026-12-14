// Pedido de correção de número de cupão (PedidoCorrecaoCupao / campanhaVouchers do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroDecidirCorrecao, errosPedidoCorrecao, lojaAtribuida, normLoja } from '../src/modulos/campo/correcao-cupao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const base = { loja_nome: 'Kero Talatona', numero_anterior: '12345', numero_novo: '12346', motivo: 'NUMERO_ILEGIVEL' };

function cenario() {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA', ponto_principal: 'Kero Talatona' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('regras puras: números de 5 dígitos, motivo (OUTRO exige detalhe), loja e decisão', () => {
  const ok = { motivo: 'engano_copiar', detalhe: null, numeroAnterior: '12345', numeroNovo: '', loja: 'Kero' };
  assert.deepEqual(errosPedidoCorrecao(ok), {});
  assert.ok(errosPedidoCorrecao({ ...ok, numeroAnterior: '123' }).numero_anterior);
  assert.ok(errosPedidoCorrecao({ ...ok, numeroNovo: '12a45' }).numero_novo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: '' }).motivo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: 'X' }).motivo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: 'OUTRO' }).detalhe);
  assert.deepEqual(errosPedidoCorrecao({ ...ok, motivo: 'OUTRO', detalhe: 'rasgado' }), {});
  assert.ok(errosPedidoCorrecao({ ...ok, loja: ' ' }).loja_nome);
  assert.equal(normLoja('  Kero  TALATÓNA '), 'kero talatona');
  assert.equal(lojaAtribuida('KERO talatona', ['Kero Talatona']), true);
  assert.equal(lojaAtribuida('Outra', ['Kero Talatona', null]), false);
  assert.equal(erroDecidirCorrecao({ veEquipa: false, estado: 'PENDENTE' })?.status, 403);
  assert.equal(erroDecidirCorrecao({ veEquipa: true, estado: 'APROVADO' })?.status, 409);
  assert.equal(erroDecidirCorrecao({ veEquipa: true, estado: 'PENDENTE' }), null);
});

test('trava: nasce PENDENTE, com estado, dia e nomes do servidor; só em seu nome e em loja atribuída; sem duplicado', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, colaborador_id: outra.id, status: 'APROVADO', decidido_por_nome: 'x', acao_nome: 'Y', data: '2020-01-01' });
    assert.equal(p.status, 'PENDENTE');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.equal(p.decidido_por_nome, null);
    assert.notEqual(p.data, '2020-01-01');
    assert.ok(p.solicitado_em);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id })).detalhes?.erros?.numero_anterior); // duplicado
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, loja_nome: 'Outra loja', numero_novo: '55555' })).detalhes?.erros?.loja_nome);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: 'nao-existe', numero_novo: '55556' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pedidos_correcao_cupao', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só a supervisão decide, uma só vez; a promotora não decide nem muda o pedido', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'pedidos_correcao_cupao', String(p.id), 'aprovar')).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(promotor, 'pedidos_correcao_cupao', String(p.id), { numero_novo: '99999' })).status >= 400); // a promotora não edita
    const ed = t.registros.atualizar(t.gestor1, 'pedidos_correcao_cupao', String(p.id), { numero_novo: '99999' });
    assert.equal(ed.numero_novo, '12346'); // nem a supervisão muda o que foi pedido
    const r = t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'recusar');
    assert.equal((r as { status?: string }).status, 'RECUSADO');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'aprovar')).status >= 400); // já decidido: a ação deixa de estar disponível
  } finally { t.fechar(); }
});
