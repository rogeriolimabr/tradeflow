import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidatosParaVotar, jaVotouNoEcra, podeVotarNoEcra } from '../src/modulos/organizacao/votacao-ecra.ts';

test('candidatos: sem desclassificadas, mais votadas primeiro, empate por nome', () => {
  const r = candidatosParaVotar([
    { id: '1', colaborador_nome: 'Zita', status: 'RECEBIDA', votos: 2 },
    { id: '2', colaborador_nome: 'Ana', status: 'RECEBIDA', votos: 2 },
    { id: '3', colaborador_nome: 'Rui', status: 'DESCLASSIFICADA', votos: 9 },
    { id: '4', colaborador_nome: 'Eva', status: 'FINALISTA', votos: 5 },
  ]);
  assert.deepEqual(r.map((p) => p.id), ['4', '2', '1']);
});

test('votar: só em campanha ativa e uma vez', () => {
  assert.equal(podeVotarNoEcra(true, false), true);
  assert.equal(podeVotarNoEcra(true, true), false);
  assert.equal(podeVotarNoEcra(false, false), false);
});

test('já votou (#289): só conta o voto do próprio utilizador, mesmo vendo os de todos', () => {
  const votos = [{ votante_id: 'u2' }, { votante_id: 'u3' }];
  assert.equal(jaVotouNoEcra(votos, 'u1'), false);
  assert.equal(jaVotouNoEcra(votos, 'u2'), true);
  assert.equal(jaVotouNoEcra([], 'u1'), false);
  assert.equal(jaVotouNoEcra(votos, undefined), false);
});
