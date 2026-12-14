// Playbook de execução (PlaybookExecucao).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { listaDePortfolio, listaDeComposicao } from '../src/modulos/campo/playbook.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: portfólio e composição validam e limpam', () => {
  assert.deepEqual(listaDePortfolio(''), []);
  assert.equal(listaDePortfolio('x'), null);
  assert.equal(listaDePortfolio('[{"categoria":" "}]'), null);
  assert.equal(listaDePortfolio('[{"categoria":"A","produtos":[{"nome":""}]}]'), null);
  assert.deepEqual(listaDePortfolio('[{"categoria":" A ","produtos":[{"nome":" P "}]}]'), [{ categoria: 'A', produtos: [{ nome: 'P', descricao: '', qualidade: '', argumento: '' }] }]);
  assert.equal(listaDeComposicao('[{"fase":"1"}]'), null);
  assert.deepEqual(listaDeComposicao('[{"passo":" Abrir "}]'), [{ fase: '', passo: 'Abrir', descritor: '' }]);
});

test('trava: um playbook por ação, listas validadas, só a gestão grava, ação fixa, não se apaga', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Ação PB' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'playbooks_execucao_campo', { acao_id: acao.id, portfolio: 'lixo' })).detalhes?.erros?.portfolio);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'playbooks_execucao_campo', { acao_id: acao.id, argumentos_venda: '[1]' })).detalhes?.erros?.argumentos_venda);
    const p = t.registros.criar(t.gestor1, 'playbooks_execucao_campo', { acao_id: acao.id, resumo: 'R', checklist_qualidade: '[" a ","","b"]' });
    assert.equal(p.checklist_qualidade, '["a","b"]');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'playbooks_execucao_campo', { acao_id: acao.id })).detalhes?.erros?.acao_id);
    const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra PB' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'playbooks_execucao_campo', p.id, { acao_id: outra.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'playbooks_execucao_campo', { acao_id: outra.id })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'playbooks_execucao_campo', {}).itens?.length, 1);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'playbooks_execucao_campo', p.id)).status >= 400);
  } finally { t.fechar(); }
});
