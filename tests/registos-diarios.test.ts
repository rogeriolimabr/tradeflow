// Diário do dia (RegistroDiarioCampo / diarioCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroRegularizarPonto } from '../src/modulos/campo/presenca-acao.ts';
import { erroFinalizarDia, ficaSemCheckout, normalizarRespostas, resumoDasRespostas } from '../src/modulos/campo/diario-campo.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: respostas, resumo, rascunho antigo e finalizar', () => {
  const r = normalizarRespostas([{ id: 1, pergunta: ' P ', categoria: 'progresso', resposta: ' vendi ' }, null, { categoria: 'dificuldades', resposta: 'chuva' }]);
  assert.equal(r.length, 3);
  assert.equal(r[0]?.resposta, 'vendi');
  assert.deepEqual(resumoDasRespostas(r), { conquistas: 'vendi', dificuldades: 'chuva', sugestoes: '' });
  assert.equal(normalizarRespostas('x').length, 0);
  assert.equal(normalizarRespostas(new Array(30).fill({})).length, 20);
  assert.equal(ficaSemCheckout({ data: '2026-12-01', status: 'RASCUNHO', checkin_em: 'x' }, '2026-12-14'), true);
  assert.equal(ficaSemCheckout({ data: '2026-12-14', status: 'RASCUNHO', checkin_em: 'x' }, '2026-12-14'), false);
  const base = { checkinEm: '2026-12-14T08:00:00Z', checkoutEm: null, data: '2026-12-14', hoje: '2026-12-14', agora: '2026-12-14T17:00:00Z' };
  assert.equal(erroFinalizarDia(base), null);
  assert.equal(erroFinalizarDia({ ...base, checkinEm: null })?.status, 409);
  assert.equal(erroFinalizarDia({ ...base, agora: '2026-12-14T07:00:00Z' })?.status, 409);
  assert.equal(erroFinalizarDia({ ...base, data: '2026-12-13' })?.status, 409);
});

test('trava: check-in do dia com hora, dia e nomes do servidor; só em seu nome; repetir recusa; finalizar uma só vez', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const d = t.registros.criar(promotor, 'registos_diarios', { colaborador_id: outra.id, status: 'FINALIZADO', data: '2020-01-01', pontos_ganhos: 99, checkin_em: '2020-01-01T00:00:00Z' });
    assert.equal(d.status, 'RASCUNHO');
    assert.equal(d.colaborador_id, ana.id);
    assert.equal(d.colaborador_nome, 'Ana');
    assert.notEqual(d.data, '2020-01-01');
    assert.equal(d.pontos_ganhos, 0);
    assert.ok(d.checkin_em && !d.checkout_em);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_diarios', {})).detalhes?.erros?.data); // já fez o check-in de hoje
    assert.ok(erroDe(() => t.registros.criar(promotor, 'registos_diarios', { acao_id: 'nao-existe' })).status >= 400);
    t.registros.atualizar(promotor, 'registos_diarios', String(d.id), { respostas_json: JSON.stringify([{ id: 1, pergunta: 'Q', categoria: 'progresso', resposta: 'bom dia' }]), status: 'FINALIZADO' });
    const f = t.registros.executarAcao(promotor, 'registos_diarios', String(d.id), 'finalizar') as { status?: string; conquistas?: string; checkout_em?: string };
    assert.equal(f.status, 'FINALIZADO');
    assert.equal(f.conquistas, 'bom dia');
    assert.ok(f.checkout_em);
    assert.equal(Number((f as { pontos_ganhos?: number }).pontos_ganhos), 5); // regra padrão: pontos_checkout
    const evs = t.store.todos('eventos_performance_campo').filter((e) => e.tipo === 'OPERACAO_DIARIO_FINALIZADO' && e.origem_id === String(d.id));
    assert.equal(evs.length, 1);
    assert.equal(Number(evs[0]?.pontos), 5);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'registos_diarios', String(d.id), 'finalizar')).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'registos_diarios', String(d.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: regularizar ponto só pela supervisão, a partir do diário com ação; cria a presença regularizada e repetir não duplica', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const d = t.registros.criar(promotor, 'registos_diarios', { acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'registos_diarios', String(d.id), 'regularizar_ponto')).status >= 400); // a promotora não regulariza
    const p = t.registros.executarAcao(t.gestor1, 'registos_diarios', String(d.id), 'regularizar_ponto') as { id?: string; ponto_regularizado?: boolean | number; status?: string; regularizado_de_visita_id?: string; regularizado_por_nome?: string; checkin_em?: string; colaborador_id?: string };
    assert.ok(p.ponto_regularizado === true || p.ponto_regularizado === 1);
    assert.equal(p.status, 'CHECKIN');
    assert.equal(p.regularizado_de_visita_id, d.id);
    assert.equal(p.checkin_em, d.checkin_em);
    assert.equal(p.colaborador_id, ana.id);
    assert.ok(p.regularizado_por_nome);
    const outra = t.registros.executarAcao(t.gestor1, 'registos_diarios', String(d.id), 'regularizar_ponto') as { id?: string };
    assert.equal(outra.id, p.id);
    assert.equal(t.registros.filtrar(t.gestor1, 'presencas_acao', { acao_id: String(acao.id) }).length, 1);
    // diário sem ação: a ação nem aparece (e a regra pura recusa com 422)
    const sem = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const d2 = t.registros.criar({ ...t.promotor1, colaborador_id: String(sem.id) }, 'registos_diarios', {});
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'registos_diarios', String(d2.id), 'regularizar_ponto')).status >= 400);
  } finally { t.fechar(); }
});

test('regras puras: regularizar ponto', () => {
  assert.equal(erroRegularizarPonto({ veEquipa: false, checkinEm: 'x', acaoId: 'a' })?.status, 403);
  assert.equal(erroRegularizarPonto({ veEquipa: true, checkinEm: null, acaoId: 'a' })?.status, 409);
  assert.equal(erroRegularizarPonto({ veEquipa: true, checkinEm: 'x', acaoId: null })?.status, 422);
  assert.equal(erroRegularizarPonto({ veEquipa: true, checkinEm: 'x', acaoId: 'a' }), null);
});

test('trava: pontos do diário — pontuação da ação desligada dá 0 e nenhum evento; regra da ação vence a da empresa, que vence o padrão', () => {
  const t = ambiente();
  try {
    // Um diário por pessoa e dia: cada cenário usa uma pessoa nova.
    const finalizar = (nome: string, acaoId?: string) => {
      const p = t.registros.criar(t.gestor1, 'colaboradores', { nome, funcao: 'PROMOTOR' });
      const promotor = { ...t.promotor1, colaborador_id: String(p.id) };
      const d = t.registros.criar(promotor, 'registos_diarios', acaoId ? { acao_id: acaoId } : {});
      const f = t.registros.executarAcao(promotor, 'registos_diarios', String(d.id), 'finalizar') as { pontos_ganhos?: number };
      const evs = t.store.todos('eventos_performance_campo').filter((e) => e.tipo === 'OPERACAO_DIARIO_FINALIZADO' && e.origem_id === String(d.id));
      return { pontos: Number(f.pontos_ganhos), eventos: evs.length, ranking: Number(evs[0]?.pontos ?? 0) };
    };
    const comRegra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Com regra própria' });
    const semRegra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Só regra da empresa' });
    const semPontos = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Sem pontos', pontuacao_ativa: false });
    assert.deepEqual(finalizar('A', String(semPontos.id)), { pontos: 0, eventos: 0, ranking: 0 });
    assert.deepEqual(finalizar('B', String(semRegra.id)), { pontos: 5, eventos: 1, ranking: 5 }); // padrão
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Empresa', pontos_checkout: 7 });
    assert.equal(finalizar('C', String(semRegra.id)).pontos, 7); // regra da empresa vence o padrão
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Ação', acao_id: comRegra.id, pontos_checkout: 9 });
    assert.deepEqual(finalizar('D', String(comRegra.id)), { pontos: 9, eventos: 1, ranking: 9 }); // regra da ação vence a da empresa
    assert.equal(finalizar('E').pontos, 7); // sem ação: regra da empresa
  } finally { t.fechar(); }
});
