// Pontos que entram no ranking: destaque do dia (promotora) e passo do roteiro concluído → eventos_performance_campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

test('trava: o destaque da promotora lança os seus pontos como evento (uma vez); a loja não pontua', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const d = t.registros.criar(t.gestor1, 'destaques_diarios_campo', { tipo: 'PROMOTORA', colaborador_id: ana.id, motivo: 'Loja perfeita', pontos: 15 });
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id);
    assert.equal(ev.length, 1);
    assert.equal(ev[0]?.tipo, 'DESTAQUE_DIA');
    assert.equal(ev[0]?.pontos, 15);
    assert.equal(ev[0]?.chave_idempotencia, `DESTAQUE:${d.id}`);
    // corrigir o destaque não repete o evento
    t.registros.atualizar(t.gestor1, 'destaques_diarios_campo', String(d.id), { motivo: 'Loja perfeita e organizada' });
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id).length, 1);
    const antes = t.store.todos('eventos_performance_campo').length;
    t.registros.criar(t.gestor1, 'destaques_diarios_campo', { tipo: 'LOJA', loja_nome: 'Kero Talatona', motivo: 'Melhor loja' });
    assert.equal(t.store.todos('eventos_performance_campo').length, antes);
  } finally { t.fechar(); }
});

test('trava: o passo do roteiro concluído lança os pontos do passo como evento, uma só vez', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const item = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Montar expositor', pontos: 4 });
    t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Passo pendente', pontos: 1 }); // mantém o roteiro incompleto (sem bónus)
    const e = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: item.id, request_id: 'r1' });
    assert.equal(t.store.todos('eventos_performance_campo').filter((x) => x.colaborador_id === ana.id).length, 0);
    t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { concluido: true });
    const ev = t.store.todos('eventos_performance_campo').filter((x) => x.colaborador_id === ana.id);
    assert.equal(ev.length, 1);
    assert.equal(ev[0]?.tipo, 'PASSO_ROTEIRO');
    assert.equal(ev[0]?.pontos, 4);
    assert.equal(ev[0]?.acao_id, acao.id);
    t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { resposta: 'x', motivo_correcao: 'Correção de texto' });
    assert.equal(t.store.todos('eventos_performance_campo').filter((x) => x.colaborador_id === ana.id).length, 1);
    // passo sem pontos não lança evento
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Sem pontos de atividade', pontos_atividade: 0 }); // sem pontos no item nem na regra
    const zero = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Sorrir', pontos: 0 });
    t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: zero.id, request_id: 'r2', concluido: true });
    assert.equal(t.store.todos('eventos_performance_campo').filter((x) => x.colaborador_id === ana.id).length, 1);
  } finally { t.fechar(); }
});
