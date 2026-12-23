// Perguntas do consumidor a partir do banco (gerar_pesquisa do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { perguntasDoConsumidor } from '../src/modulos/campo/pesquisa-extra.ts';

// tipo-unknown: valores de teste heterogéneos
const b = (o: Record<string, unknown>) => ({ id: 'x', enunciado: 'P', funcao_alvo: 'CONSUMIDOR', acao_id: null, tipo_resposta: 'TEXTO', opcoes: null, ordem: 0, ativo: true, ...o }) as Parameters<typeof perguntasDoConsumidor>[0][number];

test('trava: só ativas para CONSUMIDOR, da ação ou sem ação, por ordem', () => {
  const r = perguntasDoConsumidor([
    b({ id: 'c', enunciado: 'C', ordem: 3 }), b({ id: 'a', enunciado: 'A', ordem: 1, acao_id: 'A1' }),
    b({ id: 'o', enunciado: 'Outra', acao_id: 'A2' }), b({ id: 'i', enunciado: 'Inativa', ativo: false }), b({ id: 's', enunciado: 'Sup', funcao_alvo: 'SUPERVISOR' }),
  ], 'A1');
  assert.deepEqual(r.map((p) => p.id), ['a', 'c']);
});

test('trava: com opções vira OPCAO; sem perguntas devolve vazio; máximo 10', () => {
  assert.equal(perguntasDoConsumidor([b({ tipo_resposta: 'OPCAO', opcoes: '["Sim","Não"]' })], 'A1')[0]?.tipo, 'OPCAO');
  assert.deepEqual(perguntasDoConsumidor([b({ opcoes: '["Sim","Não"]' })], 'A1')[0]?.opcoes, ['Sim', 'Não']);
  assert.deepEqual(perguntasDoConsumidor([], 'A1'), []);
  assert.equal(perguntasDoConsumidor(Array.from({ length: 15 }, (_, i) => b({ id: `q${i}`, ordem: i })), 'A1').length, 10);
});

import { errosConsumidor } from '../src/modulos/campo/pesquisa-extra.ts';
const base = { nome: 'Ana', perguntas: [{ id: 'p1' }], respostas: [{ id: 'p1', resposta: 'Sim' }], idade: null, genero: null };

test('trava: ação que exige idade recusa resposta sem idade; sem a exigência passa', () => {
  assert.equal(errosConsumidor({ ...base, exigeIdade: true })?.campo, 'consumidor_idade');
  assert.equal(errosConsumidor({ ...base, exigeIdade: true, idade: 30 }), null);
  assert.equal(errosConsumidor(base), null);
});

test('trava: ação que exige género recusa resposta sem género', () => {
  assert.equal(errosConsumidor({ ...base, exigeGenero: true })?.campo, 'genero');
  assert.equal(errosConsumidor({ ...base, exigeGenero: true, genero: '  ' })?.campo, 'genero');
  assert.equal(errosConsumidor({ ...base, exigeGenero: true, genero: 'F' }), null);
});
