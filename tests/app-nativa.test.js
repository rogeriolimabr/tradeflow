// App nativa (decisões D6/D7): token Bearer usa a mesma sessão do site; só origens da app passam o CORS;
// endereços de registo por parâmetro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { origemDaApp } from '../src/nucleo/servidor/origens.ts';
import { rotaFicha, rotaEditar, rotaLista } from '../src/lib/rotas.ts';

const pedido = (cabecalhos) => new Request('https://tf.vercel.app/api/auth/eu', { headers: cabecalhos });

test('token Bearer da app abre a mesma sessão; token inválido ou ausente é recusado', () => {
  const t = ambiente();
  try {
    const u = t.registros.criar(t.admin, 'usuarios', { nome: 'Ana', email: 'ana@teste.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const usuario = t.store.obter('usuarios', u.id);
    t.store.substituir('usuarios', { ...usuario, deve_trocar_senha: false });
    const { token } = t.acesso.sessoes.criar(usuario, { ip: 'teste' });
    const r = t.autenticacao.resolver(pedido({ authorization: `Bearer ${token}` }), { publica: false, caminho: '/api/auth/eu' });
    assert.equal(r.usuario.id, u.id);
    assert.throws(() => t.autenticacao.resolver(pedido({ authorization: 'Bearer x'.padEnd(40, 'y') }), { publica: false, caminho: '/api/auth/eu' }), (e) => e.status === 401);
    assert.throws(() => t.autenticacao.resolver(pedido({}), { publica: false, caminho: '/api/auth/eu' }), (e) => e.status === 401);
    t.acesso.sessoes.encerrar(token);
    assert.throws(() => t.autenticacao.resolver(pedido({ authorization: `Bearer ${token}` }), { publica: false, caminho: '/api/auth/eu' }), (e) => e.status === 401, 'sair encerra também o token da app');
  } finally { t.fechar(); }
});

test('CORS: só as origens da app nativa; outras só por configuração explícita', () => {
  assert.ok(origemDaApp('https://localhost', {}));
  assert.ok(origemDaApp('capacitor://localhost', {}));
  assert.ok(!origemDaApp('https://site-qualquer.com', {}));
  assert.ok(!origemDaApp(null, {}));
  assert.ok(origemDaApp('https://teste.local', { TF_ORIGENS_APP: 'https://teste.local' }));
});

test('endereços de registo por parâmetro (funcionam como ficheiros estáticos)', () => {
  assert.equal(rotaFicha('visitas', 'abc 1'), '/r/visitas/ver?id=abc+1');
  assert.equal(rotaEditar('lojas', 'x'), '/r/lojas/editar?id=x');
  assert.equal(rotaLista('visitas', { data: '2026-12-07', vazio: '' }), '/r/visitas?data=2026-12-07');
});
