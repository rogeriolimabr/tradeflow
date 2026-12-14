// Pedidos de acesso e contas sem perfil (PedidoAcessoCampo / ContaSemPerfilCampo): regras puras e travas do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroDeTransicaoPedido, errosDuplicada } from '../src/modulos/campo/acessos.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: transição do pedido e conta duplicada', () => {
  assert.equal(erroDeTransicaoPedido('PENDENTE', 'APROVADO'), null);
  assert.ok(erroDeTransicaoPedido('APROVADO', 'REJEITADO'));
  assert.ok(erroDeTransicaoPedido('PENDENTE', 'PENDENTE'));
  assert.ok(erroDeTransicaoPedido('PENDENTE', 'XPTO'));
  assert.deepEqual(errosDuplicada('a@x.ao', 'b@x.ao'), {});
  assert.ok(errosDuplicada('a@x.ao', ' ').email_correto);
  assert.ok(errosDuplicada('a@x.ao', 'lixo').email_correto);
  assert.ok(errosDuplicada('a@x.ao', 'A@X.ao').email_correto);
});

test('trava: pedido nasce PENDENTE com a identidade do servidor, sem repetição, tratado uma só vez pela gestão', () => {
  const t = ambiente();
  try {
    const promotor = { ...t.promotor1, email: 'p1@x.ao' };
    const p = t.registros.criar(promotor, 'pedidos_acesso_campo', { motivo: ' Preciso ', email: 'falso@x.ao', user_id: 'outro', status: 'APROVADO', rota: '/campo' });
    assert.equal(p.status, 'PENDENTE'); assert.equal(p.email, 'p1@x.ao'); assert.equal(p.user_id, 'u-p1'); assert.equal(p.motivo, 'Preciso');
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_acesso_campo', { motivo: 'Outra vez', rota: '/campo' })).detalhes?.erros?.motivo);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'pedidos_acesso_campo', { motivo: 'Sem e-mail' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(promotor, 'pedidos_acesso_campo', p.id, { status: 'APROVADO' })).status >= 400);
    assert.equal(t.registros.listar({ ...t.promotor1, id: 'u-p2' }, 'pedidos_acesso_campo', {}).itens?.length ?? 0, 0);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_acesso_campo', p.id, { motivo: 'Mudei' })).status >= 400);
    const r = t.registros.atualizar(t.gestor1, 'pedidos_acesso_campo', p.id, { status: 'APROVADO' });
    assert.equal(r.status, 'APROVADO'); assert.equal(r.resolvido_por_id, 'u-g1'); assert.ok(r.resolvido_em);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_acesso_campo', p.id, { status: 'REJEITADO' })).detalhes?.erros?.status);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pedidos_acesso_campo', p.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: conta sem perfil só da gestão, única, duplicada exige e-mail correto', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.gestor1, 'contas_sem_perfil_campo', { user_id: 'u9', email: ' Ana@X.co ' });
    assert.equal(c.email, 'ana@x.co');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'contas_sem_perfil_campo', { user_id: 'u10', email: 'ana@x.co' })).detalhes?.erros?.email);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'contas_sem_perfil_campo', { user_id: 'u11', email: 'z@x.ao' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'contas_sem_perfil_campo', c.id, { marcado_duplicado: true })).detalhes?.erros?.email_correto);
    const m = t.registros.atualizar(t.gestor1, 'contas_sem_perfil_campo', c.id, { marcado_duplicado: true, email_correto: 'ana@x.ao' });
    assert.equal(m.marcado_por_id, 'u-g1'); assert.ok(m.marcado_em);
    const d = t.registros.atualizar(t.gestor1, 'contas_sem_perfil_campo', c.id, { marcado_duplicado: false });
    assert.equal(d.email_correto, null); assert.equal(d.marcado_em, null);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'contas_sem_perfil_campo', c.id)).status >= 400);
  } finally { t.fechar(); }
});
