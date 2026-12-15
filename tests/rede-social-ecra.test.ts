import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comentariosPorPost, feedVisivel, storiesAtivos } from '../src/modulos/organizacao/rede-social-ecra.ts';

test('rede social: feed esconde removidos e arquivados e ordena do mais recente', () => {
  const f = feedVisivel([
    { id: 'a', criado_em: '2026-12-14T10:00:00Z' }, { id: 'b', criado_em: '2026-12-15T10:00:00Z' },
    { id: 'c', moderacao_status: 'REJEITADO', criado_em: '2026-12-15T11:00:00Z' }, { id: 'd', arquivado: true },
  ]);
  assert.deepEqual(f.map((p) => p.id), ['b', 'a']);
});

test('rede social: comentários contam por publicação sem arquivados nem órfãos', () => {
  const m = comentariosPorPost([{ id: '1', post_id: 'a' }, { id: '2', post_id: 'a' }, { id: '3', post_id: 'b', arquivado: true }, { id: '4' }]);
  assert.equal(m.get('a'), 2);
  assert.equal(m.has('b'), false);
});

test('rede social: stories só os não expirados, com contagem de quem viu (JSON inválido = 0)', () => {
  const agora = new Date('2026-12-15T12:00:00Z');
  const s = storiesAtivos([
    { id: '1', expira_em: '2026-12-15T20:00:00Z', visualizacoes: '["u1","u2"]' },
    { id: '2', expira_em: '2026-12-15T11:59:00Z' }, { id: '3' },
    { id: '4', expira_em: '2026-12-15T13:00:00Z', visualizacoes: 'lixo' }, { id: '5', expira_em: '2026-12-16T00:00:00Z', arquivado: true },
  ], agora);
  assert.deepEqual(s.map((x) => [x.id, x.vistas]), [['4', 0], ['1', 2]]);
});

import { pessoasSugeridas, resumoAmizades } from '../src/modulos/organizacao/rede-social-ecra.ts';

const AM = [
  { id: '1', solicitante_id: 'eu', destinatario_id: 'b', destinatario_nome: 'Bela', status: 'PENDENTE' },
  { id: '2', solicitante_id: 'c', solicitante_nome: 'Carlos', destinatario_id: 'eu', status: 'PENDENTE' },
  { id: '3', solicitante_id: 'd', solicitante_nome: 'Dina', destinatario_id: 'eu', status: 'ACEITE' },
  { id: '4', solicitante_id: 'eu', destinatario_id: 'e', destinatario_nome: 'Eva', status: 'ACEITE' },
  { id: '5', solicitante_id: 'eu', destinatario_id: 'f', status: 'RECUSADA' },
  { id: '6', solicitante_id: 'x', destinatario_id: 'y', status: 'ACEITE' },
];

test('rede social: resumo das amizades separa recebidos, enviados e amigos (só da pessoa)', () => {
  const r = resumoAmizades(AM, 'eu');
  assert.deepEqual(r.recebidos.map((a) => a.id), ['2']);
  assert.deepEqual(r.enviados.map((a) => a.id), ['1']);
  assert.deepEqual(r.amigos.map((a) => a.nome), ['Dina', 'Eva']);
});

test('rede social: sugestões excluem eu, pedidos, amigos, inativos e clientes; recusadas voltam; termo sem acentos', () => {
  const p = [
    { id: 'eu', nome: 'Eu' }, { id: 'b', nome: 'Bela' }, { id: 'c', nome: 'Carlos' }, { id: 'd', nome: 'Dina' }, { id: 'e', nome: 'Eva' },
    { id: 'f', nome: 'Fátima' }, { id: 'g', nome: 'Gil', ativo: false }, { id: 'h', nome: 'Hélio', papel: 'cliente' }, { id: 'i', nome: 'Inês' },
  ];
  assert.deepEqual(pessoasSugeridas(p, AM, 'eu').map((x) => x.id), ['f', 'i']);
  assert.deepEqual(pessoasSugeridas(p, AM, 'eu', 'FATIMA').map((x) => x.id), ['f']);
  assert.equal(pessoasSugeridas(p, AM, 'eu', '', 1).length, 1);
});
