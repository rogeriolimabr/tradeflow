// Fotos da ação (FotoAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { estadoDaFoto, horaDeLuanda } from '../src/modulos/campo/fotos-acao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: órfã sem loja ou sem promotora, offline pendente, hora de Luanda', () => {
  assert.equal(estadoDaFoto({ pontoNome: '', promotoraNome: 'Ana' }), 'POR_CLASSIFICAR');
  assert.equal(estadoDaFoto({ pontoNome: 'Kero', promotoraNome: null }), 'POR_CLASSIFICAR');
  assert.equal(estadoDaFoto({ pontoNome: 'Kero', promotoraNome: 'Ana', origem: 'OFFLINE' }), 'PENDENTE');
  assert.equal(estadoDaFoto({ pontoNome: 'Kero', promotoraNome: 'Ana' }), 'ENVIADA');
  assert.equal(horaDeLuanda(new Date('2026-12-14T23:30:00Z')), '00:30');
});

test('trava: ação, tipo e ficheiro obrigatórios; dia, hora, nomes e estado vêm do servidor', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const f = t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, colaborador_id: ana.id, tipo: 'EXECUCAO', file_uri: 'u/1', ponto_nome: 'Kero Talatona', estado: 'FALHOU', data_local: '2020-01-01', tentativas: 9, promotora_nome: 'Y' });
    assert.equal(f.acao_nome, 'Natal Kero');
    assert.equal(f.promotora_nome, 'Ana');
    assert.equal(f.estado, 'ENVIADA');
    assert.equal(f.tentativas, 0);
    assert.notEqual(f.data_local, '2020-01-01');
    assert.match(String(f.hora_local), /^\d\d:\d\d$/);
    const orfa = t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, colaborador_id: ana.id, tipo: 'CHECKIN', file_uri: 'u/2' });
    assert.equal(orfa.estado, 'POR_CLASSIFICAR');
    const off = t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, colaborador_id: ana.id, tipo: 'TROCA', file_uri: 'u/3', ponto_nome: 'Kero', origem: 'OFFLINE' });
    assert.equal(off.estado, 'PENDENTE');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, tipo: 'TROCA', file_uri: '' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, tipo: 'XPTO', file_uri: 'u' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: 'nao-existe', tipo: 'TROCA', file_uri: 'u' })).detalhes?.erros?.acao_id);
  } finally { t.fechar(); }
});

test('trava: só a classificação muda (loja passa a ENVIADA); ficheiro fixo; não se arquiva; promotora só cria', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const f = t.registros.criar(t.gestor1, 'fotos_acao', { acao_id: acao.id, colaborador_id: ana.id, tipo: 'CHECKIN', file_uri: 'u/1' });
    assert.equal(f.estado, 'POR_CLASSIFICAR');
    const c = t.registros.atualizar(t.gestor1, 'fotos_acao', String(f.id), { ponto_nome: 'Kero Viana', file_uri: 'outro', tipo: 'TROCA' });
    assert.equal(c.ponto_nome, 'Kero Viana');
    assert.equal(c.estado, 'ENVIADA');
    assert.equal(c.file_uri, 'u/1');
    assert.equal(c.tipo, 'CHECKIN');
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'fotos_acao', String(f.id))).status >= 400);
    assert.ok(erroDe(() => t.registros.obter(t.promotor1, 'fotos_acao', String(f.id))).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'fotos_acao', String(f.id), { descricao: 'x' })).status >= 400);
  } finally { t.fechar(); }
});
