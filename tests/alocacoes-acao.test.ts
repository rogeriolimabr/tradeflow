// Alocações às ações (AlocacaoAcao e substituirEquipeCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroSubstituicao, jaAtivaNaAcao } from '../src/modulos/campo/alocacoes.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const acao = r.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = r.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const bia = r.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
  const aloc = (pessoa: { id: string }, extra: Record<string, unknown> = {}) => r.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_tipo: 'PROMOTORA', pessoa_id: pessoa.id, ...extra }); // tipo-unknown: dados de teste de qualquer tipo
  return { ...t, r, acao, ana, bia, aloc };
}

test('regra pura: substituição exige vínculo ativo da mesma ação e função, outra pessoa e motivo', () => {
  const velho = { acao_id: 'a1', pessoa_tipo: 'PROMOTORA', pessoa_id: 'p1', status: 'ATIVA' };
  const novo = { acao_id: 'a1', pessoa_tipo: 'PROMOTORA', pessoa_id: 'p2', status: 'ATIVA' };
  assert.equal(erroSubstituicao(velho, novo, 'Doente'), null);
  assert.equal(erroSubstituicao(velho, novo, '  ')?.campo, 'motivo_substituicao');
  assert.equal(erroSubstituicao(null, novo, 'x')?.campo, 'substitui_alocacao_id');
  assert.equal(erroSubstituicao({ ...velho, status: 'ENCERRADA' }, novo, 'x')?.campo, 'substitui_alocacao_id');
  assert.equal(erroSubstituicao({ ...velho, acao_id: 'a2' }, novo, 'x')?.campo, 'substitui_alocacao_id');
  assert.equal(erroSubstituicao(velho, { ...novo, pessoa_tipo: 'SUPERVISOR' }, 'x')?.campo, 'pessoa_tipo');
  assert.equal(erroSubstituicao(velho, { ...novo, pessoa_id: 'p1' }, 'x')?.campo, 'pessoa_id');
});

test('regra pura: uma pessoa só tem um vínculo ativo por ação', () => {
  const v = { id: '1', acao_id: 'a1', pessoa_tipo: 'PROMOTORA', pessoa_id: 'p1', status: 'ATIVA' };
  assert.equal(jaAtivaNaAcao([v], { ...v, id: undefined }), true);
  assert.equal(jaAtivaNaAcao([v], { ...v }, '1'), false);
  assert.equal(jaAtivaNaAcao([v], { ...v, status: 'RESERVA' }), false);
  assert.equal(jaAtivaNaAcao([{ ...v, status: 'ENCERRADA' }], { ...v }), false);
  assert.equal(jaAtivaNaAcao([v], { ...v, acao_id: 'a2' }), false);
});

test('trava: o nome vem do colaborador e não do pedido', () => {
  const t = cenario();
  try {
    const a = t.aloc(t.ana, { pessoa_nome: 'Outra' });
    assert.equal(a.pessoa_nome, 'Ana');
    assert.equal(a.status, 'ATIVA');
  } finally { t.fechar(); }
});

test('trava: a pessoa tem de estar ativa e a ação existir', () => {
  const t = cenario();
  try {
    const off = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Off', funcao: 'PROMOTOR', status: 'INATIVO' });
    assert.ok(erroDe(() => t.aloc(off)).detalhes.erros.pessoa_id);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'alocacoes_acao', { acao_id: 'nao-existe', pessoa_tipo: 'PROMOTORA', pessoa_id: t.ana.id })).detalhes.erros.acao_id);
  } finally { t.fechar(); }
});

test('trava: não há duas alocações ativas da mesma pessoa na ação (reserva e outra ação passam)', () => {
  const t = cenario();
  try {
    t.aloc(t.ana);
    assert.ok(erroDe(() => t.aloc(t.ana)).detalhes.erros.pessoa_id);
    assert.equal(t.aloc(t.ana, { status: 'RESERVA' }).status, 'RESERVA');
    const outra = t.r.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    assert.ok(t.r.criar(t.gestor1, 'alocacoes_acao', { acao_id: outra.id, pessoa_tipo: 'PROMOTORA', pessoa_id: t.ana.id }));
  } finally { t.fechar(); }
});

test('trava: fim não anterior ao início; não nasce encerrada; ação e pessoa não se trocam', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.aloc(t.ana, { data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes.erros.data_fim);
    assert.ok(erroDe(() => t.aloc(t.ana, { status: 'ENCERRADA' })).detalhes.erros.status);
    const a = t.aloc(t.ana);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'alocacoes_acao', a.id, { pessoa_id: t.bia.id })).detalhes.erros.pessoa_id);
    const outra = t.r.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'alocacoes_acao', a.id, { acao_id: outra.id })).detalhes.erros.acao_id);
  } finally { t.fechar(); }
});

test('trava: substituir cria o vínculo novo, fecha o antigo e preserva o histórico', () => {
  const t = cenario();
  try {
    const velha = t.aloc(t.ana, { data_inicio: '2026-12-01', data_fim: '2026-12-31', ponto_principal: 'Kero Viana', turno: 'MANHA', principal: true });
    const nova = t.aloc(t.bia, { substitui_alocacao_id: velha.id, motivo_substituicao: 'Baixa médica' });
    assert.equal(nova.status, 'ATIVA');
    assert.equal(nova.data_fim, '2026-12-31');
    assert.equal(nova.ponto_principal, 'Kero Viana');
    assert.equal(nova.principal, true);
    const fechada = t.r.obter(t.gestor1, 'alocacoes_acao', velha.id);
    assert.equal(fechada.status, 'ENCERRADA');
    assert.equal(fechada.substituido_por_alocacao_id, nova.id);
    assert.equal(fechada.motivo_substituicao, 'Baixa médica');
    assert.ok(fechada.substituido_em);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'alocacoes_acao', velha.id, { observacoes: 'x' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: substituição recusada sem motivo, sem vínculo ativo, com a mesma pessoa ou noutra função', () => {
  const t = cenario();
  try {
    const velha = t.aloc(t.ana);
    assert.ok(erroDe(() => t.aloc(t.bia, { substitui_alocacao_id: velha.id })).detalhes.erros.motivo_substituicao);
    assert.ok(erroDe(() => t.aloc(t.ana, { substitui_alocacao_id: velha.id, motivo_substituicao: 'x', status: 'RESERVA' })).detalhes.erros.pessoa_id);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'alocacoes_acao', { acao_id: t.acao.id, pessoa_tipo: 'SUPERVISOR', pessoa_id: t.bia.id, substitui_alocacao_id: velha.id, motivo_substituicao: 'x' })).detalhes.erros.pessoa_tipo);
    t.aloc(t.bia);
    // a Bia já está ativa na ação: pedir a substituição com outro estado não contorna a trava
    assert.ok(erroDe(() => t.aloc(t.bia, { substitui_alocacao_id: velha.id, motivo_substituicao: 'x', status: 'RESERVA' })).detalhes.erros.pessoa_id);
    const dan = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Dan', funcao: 'PROMOTOR' });
    t.aloc(dan, { substitui_alocacao_id: velha.id, motivo_substituicao: 'x' });
    const cat = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Cat', funcao: 'PROMOTOR' });
    assert.ok(erroDe(() => t.aloc(cat, { substitui_alocacao_id: velha.id, motivo_substituicao: 'y' })).detalhes.erros.substitui_alocacao_id);
  } finally { t.fechar(); }
});

test('trava: substituído por/em são só do servidor e o promotor não grava', () => {
  const t = cenario();
  try {
    const a = t.aloc(t.ana, { substituido_por_alocacao_id: 'falso', substituido_em: '2020-01-01T00:00:00Z' });
    assert.ok(!a.substituido_por_alocacao_id && !a.substituido_em);
    assert.throws(() => t.r.criar(t.promotor1, 'alocacoes_acao', { acao_id: t.acao.id, pessoa_tipo: 'PROMOTORA', pessoa_id: t.bia.id }));
  } finally { t.fechar(); }
});
