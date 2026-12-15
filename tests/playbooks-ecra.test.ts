// T50n — regras puras do ecrã dos playbooks de execução.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPlaybooks, resumoDePlaybook } from '../src/modulos/campo/playbooks-ecra.ts';

test('playbook: contagens das listas e listas inválidas a zero', () => {
  const r = resumoDePlaybook({
    id: '1',
    portfolio: JSON.stringify([{ categoria: 'A', produtos: [{ nome: 'x', descricao: '', qualidade: '', argumento: '' }, { nome: 'y', descricao: '', qualidade: '', argumento: '' }] }]),
    composicao_execucao: JSON.stringify([{ fase: 'f', passo: 'p', descritor: '' }]),
    argumentos_venda: JSON.stringify(['a', 'b']),
    checklist_qualidade: 'não é json',
  });
  assert.deepEqual(r, { categorias: 1, produtos: 2, passos: 1, argumentos: 2, checklist: 0 });
});

test('playbook: ordem alfabética e sem nome no fim', () => {
  const ids = ordenarPlaybooks([{ id: 'c' }, { id: 'b', cliente_nome: 'Zeta' }, { id: 'a', cliente_nome: 'Alfa' }]).map((p) => p.id);
  assert.deepEqual(ids, ['a', 'b', 'c']);
});
