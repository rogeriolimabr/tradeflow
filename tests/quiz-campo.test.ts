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

test('trava: perguntas só da gestão, tentativa corrigida e numerada pelo servidor, imutável, pontos só na 1.ª aprovação', async () => {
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
    assert.equal(a.score, 100); assert.equal(a.aprovado, 'SIM'); assert.equal(a.tentativa, 1); assert.equal(a.pessoa_nome, 'Ana'); assert.equal(a.treinamento_titulo, 'Produto X'); assert.equal(a.pontos_ganhos, 20);
    const erradas = JSON.stringify([{ pergunta_id: p1.id, escolha: 0 }, { pergunta_id: p2.id, escolha: 2 }]);
    const b = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: erradas });
    assert.equal(b.score, 50); assert.equal(b.aprovado, 'NAO'); assert.equal(b.tentativa, 2); assert.equal(b.pontos_ganhos, 0);
    const c2 = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: certas });
    assert.equal(c2.aprovado, 'SIM'); assert.equal(c2.pontos_ganhos, 0); // só a 1.ª aprovação pontua
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id && e.tipo === 'TREINAMENTO_APROVADO');
    assert.equal(ev.length, 1); assert.equal(ev[0]?.pontos, 20); assert.equal(ev[0]?.origem_id, a.id);
    const q = await import('../src/modulos/campo/quiz.ts');
    assert.equal(q.pontosQuizTreinamento(true, false, 80, 10), 8); assert.equal(q.pontosQuizTreinamento(false, false, 60, 10), 0); assert.equal(q.pontosQuizTreinamento(true, false, 100, 50, 30), 30);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, respostas_json: JSON.stringify([{ pergunta_id: p1.id, escolha: 1 }]) })).detalhes?.erros?.respostas_json);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'tentativas_quiz_campo', a.id, { score: 0 })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'tentativas_quiz_campo', a.id)).status >= 400);
    const nova = t.registros.atualizar(t.gestor1, 'perguntas_quiz_campo', p1.id, { ativa: false });
    assert.equal(nova.versao_quiz, 2);
  } finally { t.fechar(); }
});

test('Cowbell: regras puras de pergunta, leitura e correção (80 %, pontos só na 1.ª aprovação)', async () => {
  const q = await import('../src/modulos/campo/quiz.ts');
  assert.deepEqual(q.errosPerguntaCowbell({ enunciado: 'P', opcoes: ['a', 'b', 'c', 'd'], respostaCorreta: 3 }), {});
  assert.ok(q.errosPerguntaCowbell({ enunciado: 'P', opcoes: ['a', 'b', 'c'], respostaCorreta: 0 }).opcoes);
  assert.ok(q.errosPerguntaCowbell({ enunciado: 'P', opcoes: ['a', 'b', 'c', 'd'], respostaCorreta: 4 }).resposta_correta);
  assert.deepEqual(q.lerRespostasCowbell('[0,1,2,3,0]'), [0, 1, 2, 3, 0]);
  assert.equal(q.lerRespostasCowbell('[0,1,2,3]'), null);
  assert.equal(q.lerRespostasCowbell('[0,1,2,3,4]'), null);
  const certas = [0, 1, 2, 3, 0];
  assert.deepEqual(q.corrigirCowbell(certas, certas, false), { resultado: { acertos: 5, total: 5, score: 100, aprovado: true, pontos: 20 } });
  assert.equal((q.corrigirCowbell(certas, [0, 1, 2, 3, 1], false) as { resultado: { score: number; aprovado: boolean; pontos: number } }).resultado.pontos, 16);
  assert.equal((q.corrigirCowbell(certas, certas, true) as { resultado: { pontos: number } }).resultado.pontos, 0);
  const mau = q.corrigirCowbell(certas, [0, 1, 2, 0, 1], false) as { resultado: { score: number; aprovado: boolean } };
  assert.equal(mau.resultado.score, 60); assert.equal(mau.resultado.aprovado, false);
});

test('trava Cowbell: lote de 5 só da gestão, tentativa corrigida pelo servidor, pontos só na 1.ª aprovação, imutável', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const ps = [0, 1, 2, 3, 0].map((r, i) => t.registros.criar(t.gestor1, 'perguntas_quiz_cowbell', { lote_id: 'L1', ordem: i + 1, enunciado: `P${i + 1}`, opcoes_json: '["a","b","c","d"]', resposta_correta: r }));
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'perguntas_quiz_cowbell', { lote_id: 'L2', ordem: 1, enunciado: 'X', opcoes_json: '["a","b","c","d"]', resposta_correta: 0 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_quiz_cowbell', { lote_id: 'L1', ordem: 1, enunciado: 'Dup', opcoes_json: '["a","b","c","d"]', resposta_correta: 0 })).detalhes?.erros?.ordem);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_quiz_cowbell', { lote_id: 'L2', ordem: 1, enunciado: 'X', opcoes_json: '["a","b"]', resposta_correta: 0 })).detalhes?.erros?.opcoes);
    assert.equal(ps.length, 5);
    const a = t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'L1', colaborador_id: ana.id, respostas_json: '[0,1,2,3,1]', score: 1, pontos_ganhos: 99 });
    assert.equal(a.score, 80); assert.equal(a.aprovado, 'SIM'); assert.equal(a.pontos_ganhos, 16); assert.equal(a.tentativa, 1); assert.equal(a.pessoa_nome, 'Ana');
    const b = t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'L1', colaborador_id: ana.id, respostas_json: '[0,1,2,3,0]' });
    assert.equal(b.pontos_ganhos, 0); assert.equal(b.tentativa, 2);
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id && e.tipo === 'QUIZ_COWBELL');
    assert.equal(ev.length, 1); assert.equal(ev[0]?.pontos, 16); assert.equal(ev[0]?.origem_id, a.id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'L1', colaborador_id: ana.id, respostas_json: '[0,1]' })).detalhes?.erros?.respostas_json);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'Nada', colaborador_id: ana.id, respostas_json: '[0,1,2,3,0]' })).detalhes?.erros?.lote_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'tentativas_quiz_cowbell', a.id, { score: 0 })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'tentativas_quiz_cowbell', a.id)).status >= 400);
  } finally { t.fechar(); }
});

test('Cowbell: o máximo de pontos vem da regra de pontuação da empresa (pontos_quiz_max)', () => {
  const t = ambiente();
  try {
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia' });
    [0, 1, 2, 3, 0].forEach((r, i) => t.registros.criar(t.gestor1, 'perguntas_quiz_cowbell', { lote_id: 'L1', ordem: i + 1, enunciado: `P${i + 1}`, opcoes_json: '["a","b","c","d"]', resposta_correta: r }));
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Empresa', pontos_quiz_max: 50 });
    const a = t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'L1', colaborador_id: bia.id, respostas_json: '[0,1,2,3,0]' });
    assert.equal(a.pontos_ganhos, 50);
    assert.equal(t.store.todos('eventos_performance_campo').find((e) => e.colaborador_id === bia.id && e.tipo === 'QUIZ_COWBELL')?.pontos, 50);
  } finally { t.fechar(); }
});

test('trava #264: quem faz o quiz lê as perguntas ativas sem resposta correta nem explicação', () => {
  const t = ambiente();
  try {
    const trein = t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'Produto Y', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' });
    t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, ordem: 2, enunciado: 'Segunda', opcoes_json: '["a","b"]', resposta_correta: 1, explicacao: 'porque sim' });
    const p1 = t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, ordem: 1, enunciado: 'Primeira', opcoes_json: '["x","y","z"]', resposta_correta: 2 });
    const off = t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, ordem: 3, enunciado: 'Inativa', opcoes_json: '["a","b"]', resposta_correta: 0 });
    t.registros.atualizar(t.gestor1, 'perguntas_quiz_campo', off.id, { ativa: false });
    const r = t.campo.perguntasQuiz(t.promotor1, { treinamento_id: trein.id });
    assert.deepEqual(r.perguntas.map((p) => p.enunciado), ['Primeira', 'Segunda']);
    assert.equal(r.perguntas[0]?.id, p1.id);
    assert.deepEqual(r.perguntas[0]?.opcoes, ['x', 'y', 'z']);
    const texto = JSON.stringify(r);
    assert.ok(!texto.includes('resposta_correta') && !texto.includes('explicacao') && !texto.includes('porque sim'));
    assert.equal(erroDe(() => t.campo.perguntasQuiz(t.promotor1, {})).status, 422);
    assert.equal(erroDe(() => t.campo.perguntasQuiz(t.promotor1, { treinamento_id: 'nao-existe' })).status, 404);
  } finally { t.fechar(); }
});

test('Cowbell: ação com pontuação desligada não lança evento no ranking', () => {
  const t = ambiente();
  try {
    const cris = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Cris' });
    [0, 1, 2, 3, 0].forEach((r, i) => t.registros.criar(t.gestor1, 'perguntas_quiz_cowbell', { lote_id: 'L1', ordem: i + 1, enunciado: `P${i + 1}`, opcoes_json: '["a","b","c","d"]', resposta_correta: r }));
    const ac = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Sem pontos', pontuacao_ativa: false });
    const tent = t.registros.criar(t.gestor1, 'tentativas_quiz_cowbell', { lote_id: 'L1', colaborador_id: cris.id, acao_id: ac.id, respostas_json: '[0,1,2,3,0]' });
    assert.equal(tent.aprovado, 'SIM');
    assert.equal(tent.pontos_ganhos, 0);
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === cris.id && e.tipo === 'QUIZ_COWBELL').length, 0);
  } finally { t.fechar(); }
});

test('quiz de treinamento: pontuação desligada na ação dá 0; pontos_quiz_max da regra limita os pontos', () => {
  const t = ambiente();
  try {
    const trein = t.registros.criar(t.admin, 'treinamentos', { empresa_id: t.emp1.id, titulo: 'Produto Y', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' });
    const p1 = t.registros.criar(t.gestor1, 'perguntas_quiz_campo', { treinamento_id: trein.id, enunciado: 'Qual?', opcoes_json: '["a","b"]', resposta_correta: 1 });
    const certas = JSON.stringify([{ pergunta_id: p1.id, escolha: 1 }]);
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia' });
    const semPont = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Sem pontos', pontuacao_ativa: false });
    const a = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: ana.id, acao_id: semPont.id, respostas_json: certas });
    assert.equal(a.aprovado, 'SIM'); assert.equal(a.pontos_ganhos, 0);
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.tipo === 'TREINAMENTO_APROVADO').length, 0);
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Quiz 10', pontos_quiz_max: 10 });
    const b = t.registros.criar(t.gestor1, 'tentativas_quiz_campo', { treinamento_id: trein.id, colaborador_id: bia.id, respostas_json: certas });
    assert.equal(b.pontos_ganhos, 10);
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.tipo === 'TREINAMENTO_APROVADO');
    assert.equal(ev.length, 1); assert.equal(ev[0]?.pontos, 10);
  } finally { t.fechar(); }
});

test('Café Angola: regras puras (10 respostas, nota = acertos × 10, aprovado ≥ 70 %, pontos só na 1.ª aprovação)', async () => {
  const q = await import('../src/modulos/campo/quiz.ts');
  const certas = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1];
  assert.deepEqual(q.lerRespostasCafe(JSON.stringify(certas)), certas);
  assert.equal(q.lerRespostasCafe('[0,1,2,3,0]'), null);
  assert.equal(q.lerRespostasCafe(JSON.stringify([...certas.slice(0, 9), 4])), null);
  assert.deepEqual(q.corrigirCafe(certas, certas, false), { resultado: { acertos: 10, total: 10, score: 100, aprovado: true, pontos: 20 } });
  const erra = (n: number) => certas.map((x, i) => (i < n ? x : (x + 1) % 4));
  const sete = erra(7);
  const r7 = q.corrigirCafe(certas, sete, false) as { resultado: { score: number; aprovado: boolean; pontos: number } };
  assert.equal(r7.resultado.score, 70); assert.equal(r7.resultado.aprovado, true); assert.equal(r7.resultado.pontos, 14);
  const r6 = q.corrigirCafe(certas, erra(6), false) as { resultado: { aprovado: boolean; pontos: number } };
  assert.equal(r6.resultado.aprovado, false); assert.equal(r6.resultado.pontos, 0);
  assert.equal((q.corrigirCafe(certas, certas, true) as { resultado: { pontos: number } }).resultado.pontos, 0);
  assert.ok('erro' in q.corrigirCafe(certas.slice(0, 5), certas.slice(0, 5), false));
});

test('trava Café Angola: lote de 10 só da gestão, tentativa corrigida pelo servidor, pontos e ranking só na 1.ª aprovação, imutável', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const certas = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1];
    const nova = (u: typeof t.gestor1, lote: string, ordem: number, opcoes = '["a","b","c","d"]') => t.registros.criar(u, 'perguntas_quiz_cafe_angola', { lote_id: lote, ordem, enunciado: `P${ordem}`, opcoes_json: opcoes, resposta_correta: certas[ordem - 1] ?? 0 });
    certas.forEach((_, i) => nova(t.gestor1, 'C1', i + 1));
    assert.ok(erroDe(() => nova(t.promotor1, 'C2', 1)).status >= 400);
    assert.ok(erroDe(() => nova(t.gestor1, 'C1', 1)).detalhes?.erros?.ordem);
    assert.ok(erroDe(() => nova(t.gestor1, 'C2', 1, '["a","b"]')).detalhes?.erros?.opcoes);
    const erra = (n: number) => certas.map((x, i) => (i < n ? x : (x + 1) % 4));
    const errada = erra(6);
    const a = t.registros.criar(t.gestor1, 'tentativas_quiz_cafe_angola', { lote_id: 'C1', colaborador_id: ana.id, respostas_json: JSON.stringify(errada), score: 100, pontos_ganhos: 99 });
    assert.equal(a.score, 60); assert.equal(a.aprovado, 'NAO'); assert.equal(a.pontos_ganhos, 0); assert.equal(a.tentativa, 1); assert.equal(a.pessoa_nome, 'Ana');
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id && e.tipo === 'TREINAMENTO_APROVADO').length, 0);
    const b = t.registros.criar(t.gestor1, 'tentativas_quiz_cafe_angola', { lote_id: 'C1', colaborador_id: ana.id, respostas_json: JSON.stringify(erra(8)) });
    assert.equal(b.score, 80); assert.equal(b.aprovado, 'SIM'); assert.equal(b.pontos_ganhos, 16); assert.equal(b.tentativa, 2);
    const c = t.registros.criar(t.gestor1, 'tentativas_quiz_cafe_angola', { lote_id: 'C1', colaborador_id: ana.id, respostas_json: JSON.stringify(certas) });
    assert.equal(c.pontos_ganhos, 0); assert.equal(c.tentativa, 3);
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ana.id && e.tipo === 'TREINAMENTO_APROVADO');
    assert.equal(ev.length, 1); assert.equal(ev[0]?.pontos, 16); assert.equal(ev[0]?.origem_id, b.id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_cafe_angola', { lote_id: 'C1', colaborador_id: ana.id, respostas_json: '[0,1]' })).detalhes?.erros?.respostas_json);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tentativas_quiz_cafe_angola', { lote_id: 'Nada', colaborador_id: ana.id, respostas_json: JSON.stringify(certas) })).detalhes?.erros?.lote_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'tentativas_quiz_cafe_angola', a.id, { score: 0 })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'tentativas_quiz_cafe_angola', a.id)).status >= 400);
  } finally { t.fechar(); }
});
