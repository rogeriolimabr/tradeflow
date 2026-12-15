// T42r — regras puras do ecrã das folgas da empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nomeDoDia, ordenarFolgas, resumoDeFolgas } from '../src/modulos/campo/folgas-ecra.ts';

test('folgas: de segunda a domingo, dia desconhecido no fim', () => {
  const r = ordenarFolgas([{ id: '1', dia: 'DOM' }, { id: '2', dia: 'XXX' }, { id: '3', dia: 'SEG' }]);
  assert.deepEqual(r.map((f) => f.id), ['3', '1', '2']);
});

test('folgas: resumo só com as ativas', () => {
  assert.equal(resumoDeFolgas([{ id: '1', dia: 'DOM', ativo: true }, { id: '2', dia: 'SAB' }, { id: '3', dia: 'QUA', ativo: false }]), 'Folgas: Sábado, Domingo');
  assert.equal(resumoDeFolgas([]), 'Sem folgas coletivas');
  assert.equal(nomeDoDia(null), 'Dia');
});
