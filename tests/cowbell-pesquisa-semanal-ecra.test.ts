// T48i+T46k+T48j — regras puras dos ecrãs das Perguntas e Tentativas do quiz Cowbell e das Perguntas da pesquisa semanal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contarOpcoesCowbell, ordenarPerguntasCowbell, resumoDePerguntasCowbell } from '../src/modulos/campo/perguntas-quiz-cowbell-ecra.ts';
import { ordenarTentativasCowbell, resumoDeTentativasCowbell } from '../src/modulos/campo/tentativas-quiz-cowbell-ecra.ts';
import { naRotacao, ordenarPerguntasSemanais, resumoDePerguntasSemanais } from '../src/modulos/campo/perguntas-pesquisa-semanal-ecra.ts';

test('perguntas Cowbell: conta opções (JSON inválido = 0), ativas primeiro e lotes distintos', () => {
  assert.equal(contarOpcoesCowbell('["a","b","c","d"]'), 4);
  assert.equal(contarOpcoesCowbell('x'), 0);
  assert.equal(contarOpcoesCowbell(undefined), 0);
  const p = [
    { id: '1', ativa: false, lote_id: 'a', ordem: 1 },
    { id: '2', ativa: true, lote_id: 'b', ordem: 2 },
    { id: '3', ativa: true, lote_id: 'b', ordem: 1 },
    { id: '4', ativa: true, lote_id: 'a', ordem: 1 },
  ];
  assert.deepEqual(ordenarPerguntasCowbell(p).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDePerguntasCowbell(p), { ativas: 3, inativas: 1, lotes: 2 });
});

test('tentativas Cowbell: reprovadas primeiro, mais recentes à frente; nota média e pontos', () => {
  const t = [
    { id: '1', aprovado: 'SIM', score: 100, pontos_ganhos: 10, data_hora: '2026-12-15T10:00:00Z' },
    { id: '2', aprovado: 'NAO', score: 40, pontos_ganhos: 0, data_hora: '2026-12-14T10:00:00Z' },
    { id: '3', aprovado: 'NAO', score: 60, pontos_ganhos: 0, data_hora: '2026-12-15T09:00:00Z' },
  ];
  assert.deepEqual(ordenarTentativasCowbell(t).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeTentativasCowbell(t), { total: 3, aprovadas: 1, reprovadas: 2, notaMedia: 67, pontos: 10 });
  assert.deepEqual(resumoDeTentativasCowbell([]), { total: 0, aprovadas: 0, reprovadas: 0, notaMedia: 0, pontos: 0 });
});

test('perguntas da pesquisa semanal: rotação primeiro, semana recente, bloco e ordem; resumo por função só da rotação', () => {
  const p = [
    { id: '1', versao_pergunta: 'v1', semana: '2026-W50', bloco: 1, ordem: 1, funcao_alvo: 'CAMPO' },
    { id: '2', versao_pergunta: 'atual', semana: '2026-W49', bloco: 1, ordem: 1, funcao_alvo: 'CAMPO' },
    { id: '3', versao_pergunta: 'atual', semana: '2026-W50', bloco: 2, ordem: 1, funcao_alvo: 'SUPERVISOR' },
    { id: '4', semana: '2026-W50', bloco: 1, ordem: 2, funcao_alvo: 'CAMPO' },
  ];
  assert.equal(naRotacao(p[3]!), true);
  assert.equal(naRotacao(p[0]!), false);
  assert.deepEqual(ordenarPerguntasSemanais(p).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDePerguntasSemanais(p), { naRotacao: 3, historico: 1, porFuncao: { CAMPO: 2, SUPERVISOR: 1 } });
});
