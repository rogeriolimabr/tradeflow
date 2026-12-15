// T43r — regras puras do ecrã dos participantes de voucher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarParticipantes, resumoDeParticipantes } from '../src/modulos/campo/vouchers-ecra.ts';

const dados = [
  { id: '1', estado_troca: 'VALIDA', data: '2026-12-10', nome_completo: 'Ana', qtd_vouchers: 2, prova_entrega: true },
  { id: '2', estado_troca: 'ANULADA', data: '2026-12-14', nome_completo: 'Bruno', qtd_vouchers: 5, prova_entrega: false },
  { id: '3', estado_troca: 'EM_REVISAO', data: '2026-12-12', nome_completo: 'Carla', qtd_vouchers: 3, prova_entrega: false },
  { id: '4', estado_troca: 'VALIDA', data: '2026-12-13', nome_completo: 'Dino', qtd_vouchers: 1, prova_entrega: false, editado_supervisor: true },
];

test('participantes de voucher: em revisão primeiro, depois válidas (mais recentes antes) e anuladas', () => {
  assert.deepEqual(ordenarParticipantes(dados).map((p) => p.id), ['3', '4', '1', '2']);
});

test('participantes de voucher: vouchers só das válidas; sem prova ignora as anuladas', () => {
  assert.deepEqual(resumoDeParticipantes(dados), { emRevisao: 1, validas: 2, anuladas: 1, vouchersValidos: 3, semProvaDeEntrega: 2, corrigidosPelaSupervisao: 1 });
});

test('participantes de voucher: quantidade inválida conta como zero', () => {
  assert.equal(resumoDeParticipantes([{ id: 'x', estado_troca: 'VALIDA', qtd_vouchers: null }, { id: 'y', estado_troca: 'VALIDA', qtd_vouchers: -4 }]).vouchersValidos, 0);
});
