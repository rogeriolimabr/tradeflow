// Quiz de formação do campo (PerguntaQuizCampo / TentativaQuizCampo): regras puras e travas do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { corrigirQuiz, errosPergunta, lerRespostasQuiz } from '../src/modulos/campo/quiz.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: pergunta válida, correção e leitura das respostas', () => {
  assert.deepEqual(errosPergunta({ enunciado: 'P?', opcoes: ['a', 'b'], respostaCorreta: 1 }), {});
  assert.ok(errosPergunta({ enunciado: ' ', opcoes: ['a', 'b'], respostaCorreta: 0 }).enunciado);
  assert.ok(errosPergunta({ enunciado: 'P', opcoes: ['a'], respostaCorreta: 0 }).opcoes);
  assert.ok(errosPergunta({ enunciado: 'P', opcoes: ['a', 'A'], respostaCorreta: 0 }).opcoes);
  assert.ok(errosPergunta({ enunciado: 'P', opcoes: ['a', ' '], respostaCorreta: 0 }).opcoes);
  assert.ok(errosPergunta({ enunciado: 'P', opcoes: ['a', 'b'], respostaCorreta: 2 }).resposta_correta);
  const ps = [{ id: 'p1', resposta_correta: 0, versao: 1 }, { id: 'p2', resposta_correta: 1, versao: 3 }];
  assert.deepEqual(corrigirQuiz(ps, [{ pergunta_id: 'p1', escolha: 0 }, { pergunta_id: 'p2', escolha: 1 }]), { resultado: { acertos: 2, total: 2, score: 100, aprovado: true, quizVersao: 3 } });
  const meio = corrigirQuiz(ps, [{ pergunta_id: 'p1', escolha: 0 }, { pergunta_id: 'p2', escolha: 0 }]);
  assert.ok('resultado' in meio && meio.resultado.score === 50 && !meio.resultado.aprovado);
  assert.ok('erro' in corrigirQuiz(ps, [{ pergunta_id: 'p1', escolha: 0 }]));
  assert.ok('erro' in corrigirQuiz(ps, [{ pergunta_id: 'p1', escolha: 0 }, { pergunta_id: 'p1', escolha: 0 }]));
  assert.ok('erro' in corrigirQuiz(ps, [{ pergunta_id: 'x', escolha: 0 }, { pergunta_id: 'p2', escolha: 1 }]));
  assert.ok('erro' in corrigirQuiz([], []));
  assert.equal(lerRespostasQuiz('[{"pergunta_id":"a","escolha":1}]')?.length, 1);
  assert.equal(lerRespostasQuiz('[{"pergunta_id":"a","escolha":"1"}]'), null);
  assert.equal(lerRespostasQuiz('lixo'), null);
});

test('trava: perguntas só da gestão, tentativa corrigida e numerada pelo servidor, imutável', () => {
  const t = ambiente();
  try {
    const trein = t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'Produto X', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const p1 = t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, enunciado: ' Qual? ', opcoes_json: '[" a ","b"]', resposta_correta: 1 });
    assert.equal(p1.enunciado, 'Qual?');
    assert.equal(p1.opcoes_json, '["a","b"]');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, enunciado: 'X', opcoes_json: '["a","b"]', resposta_correta: 5 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, enunciado: 'X', opcoes_json: '["a","b"]', resposta_correta: 0 })).status >= 400);
    const p2 = t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, ordem: 2, enunciado: 'Outra', opcoes_json: '["a","b","c"]', resposta_correta: 2 });
    const certas = JSON.stringify([{ pergunta_id: p1.id, escolha: 1 }, { pergunta_id: p2.id, escolha: 2 }]);
    const a = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: certas, score: 5, aprovado: 'NAO', pessoa_nome: 'Falso' });
    assert.equal(a.score, 100); assert.equal(a.aprovado, 'SIM'); assert.equal(a.tentativa, 1); assert.equal(a.pessoa_nome, 'Ana'); assert.equal(a.treinamento_titulo, 'Produto X'); assert.equal(a.pontos_ganhos, 0);
    const erradas = JSON.stringify([{ pergunta_id: p1.id, escolha: 0 }, { pergunta_id: p2.id, escolha: 2 }]);
    const b = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: erradas });
    assert.equal(b.score, 50); assert.equal(b.aprovado, 'NAO'); assert.equal(b.tentativa, 2);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: JSON.stringify([{ pergunta_id: p1.id, escolha: 1 }]) })).detalhes?.erros?.respostas_json);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'tentativas_quiz_campo', a.id, { score: 0 })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'tentativas_quiz_campo', a.id)).status >= 400);
    const nova = t.registros.atualizar(t.gestor1, 'perguntas_quiz_campo', p1.id, { ativa: false });
    assert.equal(nova.versao_quiz, 2);
  } finally { t.fechar(); }
});
