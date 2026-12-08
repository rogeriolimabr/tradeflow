import test from 'node:test';
import assert from 'node:assert/strict';
import { consolidarPontosDuplicados } from '../src/modulos/campo/consolidacao-pontos.ts';

const agora = '2026-12-08T10:00:00.000Z';

test('presenças duplicadas: fica a mais antiga, as outras fecham sem apagar', () => {
  const r = consolidarPontosDuplicados({ agora, pontos: [], atas: [
    { id: 'b', user_id: 'u1', data: '2026-12-08', criado_em: '2026-12-08T08:05:00Z', observacao: 'x' },
    { id: 'a', user_id: 'u1', data: '2026-12-08', criado_em: '2026-12-08T08:00:00Z' },
    { id: 'c', user_id: 'u2', data: '2026-12-08', criado_em: '2026-12-08T08:00:00Z' } ] });
  assert.equal(r.atas.length, 1);
  assert.equal(r.atas[0]?.id, 'b'); assert.equal(r.atas[0]?.status, 'FECHADO_AUTO'); assert.equal(r.atas[0]?.saida_nao_registada, true);
  assert.match(r.atas[0]?.observacao ?? '', /^\[CONSOLIDADO p\/ a em 2026-12-08T10:00:00.000Z\] x$/);
  assert.equal(r.registos_apagados, 0);
});

test('pontos eletrónicos duplicados por nome e dia: marca na descrição; sem nome ou data fica de fora', () => {
  const r = consolidarPontosDuplicados({ agora, atas: [], pontos: [
    { id: 'p1', nome_pessoa: 'Ana', data: '2026-12-08', criado_em: '1' }, { id: 'p2', nome_pessoa: 'Ana', data: '2026-12-08', criado_em: '2' },
    { id: 'p3', data: '2026-12-08', criado_em: '3' }, { id: 'p4', nome_pessoa: 'Ana', criado_em: '4' } ] });
  assert.deepEqual(r.pontos.map((p) => p.id), ['p2']);
  assert.match(r.pontos[0]?.descricao ?? '', /p\/ p1/);
});

test('textos longos são cortados (observação 500, descrição 1000)', () => {
  const r = consolidarPontosDuplicados({ agora, atas: [
    { id: 'a', user_id: 'u', data: 'd', criado_em: '1' }, { id: 'b', user_id: 'u', data: 'd', criado_em: '2', observacao: 'x'.repeat(900) } ],
    pontos: [ { id: 'p1', nome_pessoa: 'A', data: 'd', criado_em: '1' }, { id: 'p2', nome_pessoa: 'A', data: 'd', criado_em: '2', descricao: 'y'.repeat(2000) } ] });
  assert.equal(r.atas[0]?.observacao.length, 500); assert.equal(r.pontos[0]?.descricao.length, 1000);
});

test('espelho: a hora oficial da presença passa ao ponto eletrónico que diverge', () => {
  const r = consolidarPontosDuplicados({ agora, atas: [ { id: 'a', user_id: 'u', user_nome: 'Ana', data: 'd', criado_em: '1', hora_entrada: '08:00', hora_saida: '16:00' } ],
    pontos: [ { id: 'p1', nome_pessoa: 'Ana', data: 'd', criado_em: '1', hora_entrada: '08:07', hora_saida: '16:00' },
      { id: 'p2', nome_pessoa: 'Bia', data: 'd', criado_em: '1', hora_entrada: '09:00' } ] });
  assert.deepEqual(r.espelhos, [{ id: 'p1', hora_entrada: '08:00', hora_saida: '16:00' }]);
});

test('espelho: já igual, ou presença sem hora de entrada ou sem nome, não gera nada', () => {
  const r = consolidarPontosDuplicados({ agora, atas: [ { id: 'a', user_id: 'u', user_nome: 'Ana', data: 'd', criado_em: '1', hora_entrada: '08:00' },
    { id: 'b', user_id: 'v', data: 'd', criado_em: '1', hora_entrada: '08:00' }, { id: 'c', user_id: 'w', user_nome: 'Cai', data: 'd', criado_em: '1' } ],
    pontos: [ { id: 'p1', nome_pessoa: 'Ana', data: 'd', criado_em: '1', hora_entrada: '08:00' }, { id: 'p3', nome_pessoa: 'Cai', data: 'd', criado_em: '1', hora_entrada: '09:00' } ] });
  assert.equal(r.espelhos.length, 0);
});
