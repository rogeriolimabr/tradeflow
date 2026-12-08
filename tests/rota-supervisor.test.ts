// Rota de hoje do supervisor (réplica de carregarRotaSupervisorHoje do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoRotaSupervisor, rotaSupervisorHoje } from '../src/modulos/campo/rota-supervisor.ts';

const lojas = [
  { id: 'l1', nome: 'Zeta', supervisor: 'Rui Silva', promotor_nome: 'Ana' },
  { id: 'l2', nome: 'Alfa', supervisor: ' rui silva ', promotor_nome: '' },
  { id: 'l3', nome: 'Beta', supervisor: 'Rui Silva', promotor_nome: 'Eva' },
  { id: 'l4', nome: 'Outra', supervisor: 'Outro', promotor_nome: 'Ivo' },
];

test('rota do supervisor: só as suas lojas, estado pelo check, roteiro diário manda na ordem', () => {
  const checks = [{ loja_id: 'l1', hora_chegada: '08:00' }, { loja: 'BETA', hora_chegada: '09:00', hora_saida: '10:00' }];
  const r = rotaSupervisorHoje(lojas, ['Rui Silva'], checks, ['l1']);
  assert.equal(r.tem_rota, true);
  assert.deepEqual(r.lojas.map((l) => `${l.loja_nome}:${l.estado}`), ['Zeta:em_loja', 'Alfa:sem_registo', 'Beta:saiu']);
  assert.equal(r.lojas.some((l) => l.loja_id === 'l4'), false);
  assert.deepEqual(rotaSupervisorHoje(lojas, ['Ninguém'], checks, []), { tem_rota: false, lojas: [] });
  assert.equal(estadoRotaSupervisor('Ana', '', ''), 'falta_bater');
});
