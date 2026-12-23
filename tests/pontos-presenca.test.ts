// Pontos da presença na ação: check-in e check-out lançam eventos; reverter o check-out estorna (idempotente).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { diaCompleto, estornosDoCheckout, pontosCheckin, pontosCheckout, pontual } from '../src/modulos/campo/pontos-presenca.ts';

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

test('trava: a presença regularizada não pontua, nem no check-out', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const p = t.registros.criar(t.gestor1, 'presencas_acao', { acao_id: acao.id, colaborador_id: ana.id }, { porServico: true, definir: { ponto_regularizado: true, colaborador_id: ana.id, data: '2026-12-20', status: 'CHECKIN', checkin_em: '2026-12-20T08:00:00.000Z' } });
    const fim = Date.now() + 5; while (Date.now() < fim) { /* espera */ }
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'checkout');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id).length, 0);
  } finally { t.fechar(); }
});

test('trava: novo check-out depois de reverter não pontua outra vez (idempotência por chave, como awardPoints)', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const fim = Date.now() + 5; while (Date.now() < fim) { /* espera */ }
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_reversao: 'Saída por engano' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout');
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id);
    assert.deepEqual(ev.map((e) => Number(e.pontos)).sort((a, b) => a - b), [-5, 5, 5]);
  } finally { t.fechar(); }
});

test('regras puras: dia completo exige passos obrigatórios e todos concluídos', () => {
  assert.equal(diaCompleto([], new Set()), false);
  assert.equal(diaCompleto(['a', 'b'], new Set(['a'])), false);
  assert.equal(diaCompleto(['a', 'b'], new Set(['a', 'b', 'c'])), true);
});

test('trava: bónus de dia completo e de substituição no check-out, uma só vez', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
    const antiga = t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: bia.id, pessoa_tipo: 'PROMOTORA', substitui_alocacao_id: antiga.id, motivo_substituicao: 'Ana doente' });
    const passo = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Foto da montra', obrigatorio: true });
    const promotor = { ...t.promotor1, colaborador_id: String(bia.id) };
    t.registros.criar(promotor, 'execucoes_roteiro_campo', { acao_id: acao.id, roteiro_item_id: String(passo.id), colaborador_id: bia.id, request_id: 'r1', concluido: true });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const fim = Date.now() + 5; while (Date.now() < fim) { /* espera */ }
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === bia.id && !['OPERACAO_ROTEIRO_COMPLETO', 'PASSO_ROTEIRO'].includes(String(e.tipo))).map((e) => [e.tipo, e.pontos]).sort();
    assert.deepEqual(ev, [['MERITO_DIA_COMPLETO', 5], ['MERITO_SUBSTITUICAO', 5], ['OPERACAO_CHECKIN', 5], ['OPERACAO_CHECKOUT', 5]]);
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_reversao: 'Saída por engano' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout');
    const tot = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === bia.id && !['OPERACAO_ROTEIRO_COMPLETO', 'PASSO_ROTEIRO'].includes(String(e.tipo))).reduce((s, e) => s + Number(e.pontos), 0);
    assert.equal(tot, 5); // os três lançamentos do check-out são estornados
  } finally { t.fechar(); }
});

test('trava: substituta ganha o dia completo também no 2.º dia; passo de outro público não bloqueia; saída sem concluir não dá o bónus', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
    const antiga = t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: bia.id, pessoa_tipo: 'PROMOTORA', substitui_alocacao_id: antiga.id, motivo_substituicao: 'Ana doente' });
    const passo = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Foto da montra', obrigatorio: true });
    t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Relatório', obrigatorio: true, publico: '["SUPERVISOR"]' });
    const promotor = { ...t.promotor1, colaborador_id: String(bia.id) };
    t.registros.criar(promotor, 'execucoes_roteiro_campo', { acao_id: acao.id, roteiro_item_id: String(passo.id), colaborador_id: bia.id, request_id: 'r1', concluido: true });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const espera = () => { const f = Date.now() + 5; while (Date.now() < f) { /* espera */ } };
    espera(); t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    const tipos = () => t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === bia.id).map((e) => String(e.tipo));
    assert.ok(tipos().includes('MERITO_DIA_COMPLETO'));
    // 2.º dia: a chave da substituição repete-se, o dia completo tem de ser lançado na mesma
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), {}, { porServico: true, definir: { data: '2026-12-20' } }); // o 1.º dia passa a ontem
    const p1 = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p1.id), {}, { porServico: true, definir: { data: '2026-12-21' } }); // dia distinto, com chaves próprias
    espera(); t.registros.executarAcao(promotor, 'presencas_acao', String(p1.id), 'checkout');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === bia.id && e.tipo === 'MERITO_DIA_COMPLETO').length, 2);
    assert.equal(tipos().filter((x) => x === 'MERITO_SUBSTITUICAO').length, 1);
    // saída sem concluir não dá o bónus de dia completo
    const acao2 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao2.id, pessoa_id: bia.id, pessoa_tipo: 'PROMOTORA' });
    const passo2 = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao2.id, titulo: 'Passo', obrigatorio: true });
    t.registros.criar(promotor, 'execucoes_roteiro_campo', { acao_id: acao2.id, roteiro_item_id: String(passo2.id), colaborador_id: bia.id, request_id: 'r2', concluido: true }); // tudo concluído: só o estado da saída impede o bónus
    const p2 = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao2.id });
    t.registros.atualizar(promotor, 'presencas_acao', String(p2.id), { motivo_saida: 'Fui embora mais cedo' });
    espera(); t.registros.executarAcao(promotor, 'presencas_acao', String(p2.id), 'sair_sem_concluir');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.acao_id === acao2.id && e.tipo === 'MERITO_DIA_COMPLETO').length, 0);
    // fecho forçado pela supervisão (INCOMPLETO): também não dá o bónus
    const acao3 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Terceira' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao3.id, pessoa_id: bia.id, pessoa_tipo: 'PROMOTORA' });
    const passo3 = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao3.id, titulo: 'Passo', obrigatorio: true });
    t.registros.criar(promotor, 'execucoes_roteiro_campo', { acao_id: acao3.id, roteiro_item_id: String(passo3.id), colaborador_id: bia.id, request_id: 'r3', concluido: true });
    const p3 = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao3.id });
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p3.id), { justificativa_fecho: 'Promotora sem rede, fecho pela supervisão' });
    espera(); t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p3.id), 'forcar_fecho');
    assert.equal(t.store.todos('presencas_acao').find((r) => r.id === p3.id)?.status, 'INCOMPLETO');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.acao_id === acao3.id && e.tipo === 'MERITO_DIA_COMPLETO').length, 0);
  } finally { t.fechar(); }
});
