// T46j+T48h+T41m — regras puras dos ecrãs do Banco de perguntas, Perguntas dos quizzes e Acessos aos links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarBancoPerguntas, resumoDoBancoPerguntas } from '../src/modulos/campo/banco-perguntas-ecra.ts';
import { contarOpcoesQuiz, ordenarPerguntasQuiz, resumoDePerguntasQuiz } from '../src/modulos/campo/perguntas-quiz-ecra.ts';
import { acessoFalhado, ordenarAcessosLink, resumoDeAcessosLink } from '../src/modulos/campo/acessos-link-ecra.ts';

test('banco de perguntas: ativas primeiro, depois função, bloco e ordem; resumo por função só das ativas', () => {
  const p = [
    { id: '1', ativo: false, funcao_alvo: 'CAMPO', bloco: 1, ordem: 1 },
    { id: '2', ativo: true, funcao_alvo: 'CAMPO', bloco: 2, ordem: 1 },
    { id: '3', ativo: true, funcao_alvo: 'CAMPO', bloco: 1, ordem: 2 },
    { id: '4', ativo: true, funcao_alvo: 'CONSUMIDOR', bloco: 1, ordem: 1 },
  ];
  assert.deepEqual(ordenarBancoPerguntas(p).map((x) => x.id), ['3', '2', '4', '1']);
  assert.deepEqual(resumoDoBancoPerguntas(p), { ativas: 3, inativas: 1, porFuncao: { CAMPO: 2, CONSUMIDOR: 1 } });
});

test('perguntas do quiz: conta opções (JSON inválido = 0), ativas primeiro e treinamentos distintos', () => {
  assert.equal(contarOpcoesQuiz('["a","b","c"]'), 3);
  assert.equal(contarOpcoesQuiz('não é json'), 0);
  assert.equal(contarOpcoesQuiz(null), 0);
  const p = [
    { id: '1', ativa: false, treinamento_id: 'a', ordem: 1 },
    { id: '2', ativa: true, treinamento_id: 'b', ordem: 2 },
    { id: '3', ativa: true, treinamento_id: 'b', ordem: 1 },
    { id: '4', ativa: true, treinamento_id: 'a', ordem: 1 },
  ];
  assert.deepEqual(ordenarPerguntasQuiz(p).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDePerguntasQuiz(p), { ativas: 3, inativas: 1, treinamentos: 2 });
});

test('acessos aos links: falhas primeiro, mais recentes à frente; anónimos contados', () => {
  const a = [
    { id: '1', resultado: 'SESSAO_ABERTA', identificador: 'ana@x.ao', criado_em: '2026-12-15T10:00:00Z' },
    { id: '2', resultado: 'LINK_REVOGADO', identificador: 'anónimo', criado_em: '2026-12-14T10:00:00Z' },
    { id: '3', resultado: 'ACESSO_INVALIDO', criado_em: '2026-12-15T09:00:00Z' },
    { id: '4', resultado: 'REDIRECIONADO_MEU_PAINEL', identificador: 'rui@x.ao', criado_em: '2026-12-15T11:00:00Z' },
  ];
  assert.equal(acessoFalhado(a[3]!), false);
  assert.deepEqual(ordenarAcessosLink(a).map((x) => x.id), ['3', '2', '4', '1']);
  assert.deepEqual(resumoDeAcessosLink(a), { total: 4, falhados: 2, anonimos: 2 });
});
