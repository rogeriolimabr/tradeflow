// Passos do roteiro da ação (RoteiroItem do Base44): uma trava, um teste; mais as regras puras de resposta e pontos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { campoDoPasso, erroEvidenciaPasso, erroRespostaPasso, passoVisivel, pontosDoPasso } from '../src/modulos/campo/itens-roteiro.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: passo com título, pontos ≥ 0, listas JSON limpas, dependência da mesma ação, ação fixa e só a gestão grava', () => {
  const t = ambiente();
  try {
    const a1 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const a2 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Verão' });
    const p1 = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: a1.id, titulo: 'Montar', opcoes: '[" a ","a","b"]', publico: '[]', pontos: 5 });
    assert.equal(p1.opcoes, '["a","b"]');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: a1.id, titulo: 'X', pontos: -1 })).detalhes?.erros?.pontos);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: a1.id, titulo: 'X', opcoes: 'não é json' })).detalhes?.erros?.opcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: a2.id, titulo: 'Y', depende_de_id: p1.id })).detalhes?.erros?.depende_de_id);
    const p2 = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: a1.id, titulo: 'Fotografar', depende_de_id: p1.id });
    assert.equal(p2.depende_de_id, p1.id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'itens_roteiro_acao', String(p1.id), { depende_de_id: p1.id })).detalhes?.erros?.depende_de_id);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'itens_roteiro_acao', String(p1.id), { acao_id: a2.id })).status, 422);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'itens_roteiro_acao', { acao_id: a1.id, titulo: 'Z' })).status >= 400);
  } finally { t.fechar(); }
});

test('regras puras: tipo de resposta, validação, visibilidade, evidência e pontos do passo', () => {
  assert.equal(campoDoPasso({ campo_tipo: 'OPCAO', opcoes: [] }), 'TEXTO_LONGO');
  assert.equal(campoDoPasso({ campo_tipo: '', tipo: 'pergunta' }), 'TEXTO');
  assert.equal(campoDoPasso({ tipo: 'checklist', opcoes: ['a'] }), 'MULTIPLA');
  assert.equal(erroRespostaPasso({ campo_tipo: 'OPCAO', opcoes: ['a'], obrigatorio: true }, {}), 'Escolha uma opção para esta atividade.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'OPCAO', opcoes: ['a'] }, { resposta_opcao: 'z' }), 'Opção inválida.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'MULTIPLA', opcoes: ['a'], obrigatorio: true }, { resposta_lista: [] }), 'Marque pelo menos uma opção.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'NUMERO' }, { resposta_numero: -1 }), 'O valor não pode ser negativo.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'SIM_NAO' }, { resposta_opcao: 'TALVEZ' }), 'Resposta inválida.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'DATA' }, { resposta: 'ontem' }), 'Data inválida.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'TEXTO', obrigatorio: true }, { resposta: ' ' }), 'Preencha a resposta desta atividade.');
  assert.equal(erroRespostaPasso({ campo_tipo: 'CONCLUSAO', obrigatorio: true }, {}), null);
  assert.equal(passoVisivel([], 'PROMOTOR'), true);
  assert.equal(passoVisivel(['TODOS'], 'X'), true);
  assert.equal(passoVisivel(['SUPERVISOR'], 'PROMOTOR'), false);
  assert.ok(erroEvidenciaPasso({ exigida: true }));
  assert.equal(erroEvidenciaPasso({ exigida: true, pendente: 'SEM_FOTO_DECLARADA' }), null);
  assert.equal(erroEvidenciaPasso({ exigida: false }), null);
  assert.equal(pontosDoPasso(7), 7);
  assert.equal(pontosDoPasso(-3), 0);
  assert.equal(pontosDoPasso(7, false), 0);
});
