// T46h — regras puras do ecrã das pesquisas do consumidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contarRespostas, ordenarPesquisasConsumidor, resumoDeConsumidor } from '../src/modulos/campo/consumidor-ecra.ts';

const dados = [
  { id: '1', acao_nome: 'A', consumidor_nome: 'Zita', consumidor_idade: 30, data: '2026-12-01' },
  { id: '2', acao_nome: 'A', consumidor_nome: 'Ana', consumidor_idade: 40, data: '2026-12-05' },
  { id: '3', acao_nome: 'B', consumidor_nome: 'Rui', consumidor_idade: 500, data: '2026-12-05' },
];

test('consumidor: mais recente primeiro, depois o nome', () => {
  assert.deepEqual(ordenarPesquisasConsumidor(dados).map((p) => p.id), ['2', '3', '1']);
});

test('consumidor: resumo ignora idades fora de 1–120 e conta por ação', () => {
  const r = resumoDeConsumidor(dados);
  assert.equal(r.total, 3);
  assert.equal(r.idadeMedia, 35);
  assert.deepEqual(r.porAcao, [{ acao: 'A', total: 2 }, { acao: 'B', total: 1 }]);
  assert.deepEqual(resumoDeConsumidor([]), { total: 0, idadeMedia: null, porAcao: [] });
});

test('consumidor: contar respostas aguenta JSON inválido', () => {
  assert.equal(contarRespostas('[{"id":"1"},{"id":"2"}]'), 2);
  assert.equal(contarRespostas('não é json'), 0);
  assert.equal(contarRespostas('{"a":1}'), 0);
  assert.equal(contarRespostas(null), 0);
});
