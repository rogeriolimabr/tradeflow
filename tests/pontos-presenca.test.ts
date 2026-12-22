// Pontos da presença na ação: check-in e check-out lançam eventos; reverter o check-out estorna (idempotente).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { estornosDoCheckout, pontosCheckin, pontosCheckout, pontual } from '../src/modulos/campo/pontos-presenca.ts';

test('regras puras: pontualidade, pontos e estornos idempotentes', () => {
  assert.equal(pontual('09:00', '', ''), false);
  assert.equal(pontual('09:00', '08:00', '10:00'), true);
  assert.equal(pontual('11:00', '08:00', '10:00'), false);
  assert.equal(pontosCheckin(true), 8);
  assert.equal(pontosCheckin(false), 5);
  assert.equal(pontosCheckout(true), 7);
  const ev = [{ tipo: 'OPERACAO_CHECKIN', pontos: 5, chave: 'checkin:a' }, { tipo: 'OPERACAO_CHECKOUT', pontos: 5, chave: 'checkout:a' }];
  assert.deepEqual(estornosDoCheckout(ev), [{ tipo: 'ESTORNO_OPERACAO_CHECKOUT', pontos: -5, chave: 'estorno:checkout:a' }]);
  assert.equal(estornosDoCheckout([...ev, { tipo: 'ESTORNO_OPERACAO_CHECKOUT', pontos: -5, chave: 'estorno:checkout:a' }]).length, 0);
});

test('trava: check-in e check-out dão pontos uma só vez; reverter o check-out estorna', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const eventos = () => t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id);
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    assert.deepEqual(eventos().map((e) => [e.tipo, e.pontos]), [['OPERACAO_CHECKIN', 5]]);
    // espera 1 ms para o check-out ficar depois do check-in
    const fim = Date.now() + 5; while (Date.now() < fim) { /* espera */ }
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    assert.deepEqual(eventos().map((e) => [e.tipo, e.pontos]).sort(), [['OPERACAO_CHECKIN', 5], ['OPERACAO_CHECKOUT', 5]]);
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_reversao: 'Saída por engano' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout');
    const tot = eventos().reduce((s, e) => s + Number(e.pontos), 0);
    assert.equal(tot, 5); // o check-out foi estornado, o check-in fica
    assert.ok(eventos().some((e) => e.tipo === 'ESTORNO_OPERACAO_CHECKOUT' && e.pontos === -5));
    // novo check-out depois da reversão pontua de novo (chave nova)
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    assert.equal(eventos().reduce((s, e) => s + Number(e.pontos), 0), 10);
  } finally { t.fechar(); }
});

test('trava: ação com pontuação desligada não dá pontos de presença', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Sem pontos', pontuacao_ativa: false });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    t.registros.criar({ ...t.promotor1, colaborador_id: String(ana.id) }, 'presencas_acao', { acao_id: acao.id });
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id).length, 0);
  } finally { t.fechar(); }
});

test('trava: presença regularizada não pontua, nem no check-out', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Regularizada' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const d = t.registros.criar(promotor, 'registos_diarios', { acao_id: acao.id, checkin_em: new Date(Date.now() - 60000).toISOString() });
    const p = t.registros.executarAcao(t.gestor1, 'registos_diarios', String(d.id), 'regularizar_ponto') as { id?: string };
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id).length, 0);
  } finally { t.fechar(); }
});
