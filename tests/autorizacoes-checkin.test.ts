// Autorizações de check-in e saída antecipada (AutorizacaoCheckinCampo / presencaAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('trava: nasce PENDENTE, com decisão e nomes só do servidor; promotor só pede em seu nome', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const p = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08', colaborador_id: outra.id, status: 'APROVADO', decidido_por_nome: 'x', acao_nome: 'Y', motivo: 'Cheguei cedo' });
    assert.equal(p.status, 'PENDENTE');
    assert.equal(p.decidido_por_nome, null);
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.tipo, 'CHECKIN_FORA_HORARIO');
  } finally { t.fechar(); }
});

test('trava: ação inexistente recusada; um só pedido pendente por pessoa, dia e tipo', () => {
  const { t, acao, promotor } = cenario();
  try {
    assert.ok(erroDe(() => t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: 'nao-existe', data: '2026-12-08' })).detalhes?.erros?.acao_id);
    t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08' });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08' })).detalhes?.erros?.data);
    t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-09' }); // outro dia passa
  } finally { t.fechar(); }
});

test('trava: saída antecipada exige a presença e a justificação', () => {
  const { t, acao, promotor } = cenario();
  try {
    const e = erroDe(() => t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08', tipo: 'SAIDA_ANTECIPADA' }));
    assert.ok(e.detalhes?.erros?.visita_id);
    assert.ok(e.detalhes?.erros?.motivo);
    const ok = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08', tipo: 'SAIDA_ANTECIPADA', visita_id: 'v1', motivo: 'Filho doente' });
    assert.equal(ok.status, 'PENDENTE');
  } finally { t.fechar(); }
});

test('trava: só a supervisão decide, uma só vez; recusar exige motivo; decisão carimbada pelo servidor', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08' });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'autorizacoes_checkin', String(p.id), 'aprovar')).status >= 400);
    assert.equal(t.registros.obter(t.gestor1, 'autorizacoes_checkin', String(p.id)).status, 'PENDENTE');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(p.id), 'recusar')).status >= 400); // sem motivo
    t.registros.atualizar(t.gestor1, 'autorizacoes_checkin', String(p.id), { motivo_decisao: 'Fora da janela' });
    const r = t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(p.id), 'recusar') as { status?: string };
    const dec = t.registros.obter(t.gestor1, 'autorizacoes_checkin', String(p.id));
    assert.equal(dec.status, 'RECUSADO', JSON.stringify(r));
    assert.equal(dec.decidido_por_nome, 'Gestor 1');
    assert.ok(dec.decidido_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(p.id), 'aprovar')).status >= 400); // já decidida
    assert.equal(t.registros.obter(t.gestor1, 'autorizacoes_checkin', String(p.id)).status, 'RECUSADO');
  } finally { t.fechar(); }
});

test('trava: aprovar carimba a decisão; promotor não edita o pedido nem lê o de outra pessoa; não se arquiva', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08' });
    t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(p.id), 'aprovar');
    const dec = t.registros.obter(t.gestor1, 'autorizacoes_checkin', String(p.id));
    assert.equal(dec.status, 'APROVADO');
    assert.equal(dec.decidido_por_id, t.gestor1.id);
    const atualizado = t.registros.atualizar(t.gestor1, 'autorizacoes_checkin', String(p.id), { status: 'PENDENTE', motivo: 'outro' });
    assert.equal(atualizado.status, 'APROVADO');
    assert.equal(atualizado.motivo, null);
    const rita = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const pr2 = { ...t.promotor1, id: 'u-p2', colaborador_id: String(rita.id) };
    assert.equal(t.registros.listar(pr2, 'autorizacoes_checkin').itens.length, 0);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'autorizacoes_checkin', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});
