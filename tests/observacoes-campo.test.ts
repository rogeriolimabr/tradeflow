// Observações de campo (ObservacaoCampo / gerirObservacoesCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroTextoObservacao, lerAnexos } from '../src/modulos/campo/observacoes.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: texto obrigatório e anexos (só com file_uri, no máximo 10, campos cortados)', () => {
  assert.ok(erroTextoObservacao('  '));
  assert.ok(erroTextoObservacao('x'.repeat(4001)));
  assert.equal(erroTextoObservacao('Faltou por doença'), null);
  assert.deepEqual(lerAnexos(null), { anexos: [], erro: null });
  assert.ok(lerAnexos('{nao').erro);
  assert.ok(lerAnexos('{"a":1}').erro);
  const muitos = JSON.stringify([{ nome: 'sem uri' }, ...Array.from({ length: 12 }, (_, i) => ({ file_uri: `f${i}`, tamanho: '7' }))]);
  const r = lerAnexos(muitos);
  assert.equal(r.anexos.length, 10);
  assert.equal(r.anexos[0]?.tamanho, 7);
});

test('trava: ação, autor, hora e nome da promotora vêm do servidor; texto obrigatório; ação inexistente recusa', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const o = t.registros.criar(t.gestor1, 'observacoes_campo', { acao_id: acao.id, texto: ' Faltou ', tipo: 'JUSTIFICATIVA_FALTA', colaborador_id: ana.id, acao_nome: 'X', autor_nome: 'Y', data_hora: '2020-01-01T00:00:00Z' });
    assert.equal(o.texto, 'Faltou');
    assert.equal(o.acao_nome, 'Natal Kero');
    assert.equal(o.colaborador_nome, 'Ana');
    assert.notEqual(o.autor_nome, 'Y');
    assert.ok(o.autor_id);
    assert.notEqual(o.data_hora, '2020-01-01T00:00:00Z');
    assert.ok(o.data);
    assert.equal(o.visivel_cliente, true);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'observacoes_campo', { acao_id: acao.id, texto: '' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'observacoes_campo', { acao_id: 'nao-existe', texto: 'a' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'observacoes_campo', { acao_id: acao.id, texto: 'a', anexos: 'lixo' })).detalhes?.erros?.anexos);
  } finally { t.fechar(); }
});

test('trava: registo imutável, e a promotora nem escreve nem lê', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const o = t.registros.criar(t.gestor1, 'observacoes_campo', { acao_id: acao.id, texto: 'Nota' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'observacoes_campo', String(o.id), { texto: 'Outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'observacoes_campo', String(o.id))).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'observacoes_campo', { acao_id: acao.id, texto: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.obter(t.promotor1, 'observacoes_campo', String(o.id))).status >= 400);
  } finally { t.fechar(); }
});
