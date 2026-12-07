// Fila offline: cada pessoa só envia o que fez, mesmo num telemóvel partilhado.
import test from 'node:test';
import assert from 'node:assert/strict';

test('fila por pessoa: o segundo utilizador do aparelho não envia os registos do primeiro', async () => {
  const fila = await import('../src/lib/fila-offline.js'); // sem IndexedDB → memória
  await fila.adicionarOperacao({ recurso: 'visitas', acao: 'criar', client_id: 'a1', dados: {} }, 'u-ana');
  await fila.adicionarOperacao({ recurso: 'visitas', acao: 'criar', client_id: 'r1', dados: {} }, 'u-rui');
  const enviados = [];
  const r = await fila.sincronizarFila({
    usuarioId: 'u-rui', enviarImagem: async () => ({ valor: 'x' }),
    enviarLote: async (ops) => { enviados.push(...ops); return { resultados: ops.map((o) => ({ op_id: o.op_id, ok: true })) }; },
  });
  assert.deepEqual(enviados.map((o) => o.client_id), ['r1']);
  assert.equal(r.pendentes, 0);
  assert.equal(r.deOutros, 1, 'o registo da Ana fica guardado à espera dela');
  assert.equal((await fila.resumoFila('u-ana')).pendentes, 1);
  assert.throws(() => fila.adicionarOperacao({ recurso: 'x' }), /sem usuário/);
});
