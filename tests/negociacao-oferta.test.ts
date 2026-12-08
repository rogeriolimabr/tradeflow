// T71b — demandas/ofertas do QUERO ligadas às travas da negociação (réplica de createOffer do app Demanda): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function base() {
  const t = ambiente();
  const cli = t.registros.criar(t.admin, 'crm_clientes', { empresa_id: t.emp1.id, nome: 'Cliente A', telefone: '923000001' });
  const prod = t.registros.criar(t.admin, 'produtos', { empresa_id: t.emp1.id, nome: 'Produto X', sku: 'PX1' });
  const dono = { ...t.gestor1, id: 'u-dono' };
  const vendedor = { ...t.gestor1, id: 'u-vend' };
  // tipo-unknown: campos livres de teste
  const demanda = (extra: Record<string, unknown> = {}) => t.registros.criar(dono, 'quero_demandas', { empresa_id: t.emp1.id, descricao: 'Preciso de X', cliente_id: cli.id, ...extra });
  const oferta = (u: typeof dono, d: { id: string }) => t.registros.criar(u, 'quero_ofertas', { empresa_id: t.emp1.id, demanda_id: d.id, produto_id: prod.id, preco_unitario_kz: 1000 });
  return { t, dono, vendedor, demanda, oferta };
}

test('trava: o dono não oferta na própria demanda; outro vendedor oferta', () => {
  const { t, dono, vendedor, demanda, oferta } = base();
  try {
    const d = demanda();
    assert.equal(erroDe(() => oferta(dono, d)).status, 400);
    assert.equal(oferta(vendedor, d).status, 'ENVIADA');
  } finally { t.fechar(); }
});

test('trava: demanda encerrada ou com prazo final passado não recebe ofertas', () => {
  const { t, vendedor, demanda, oferta } = base();
  try {
    assert.equal(erroDe(() => oferta(vendedor, demanda({ status: 'CANCELADA' }))).status, 400);
    assert.equal(erroDe(() => oferta(vendedor, demanda({ expira_em: '2020-01-01T00:00:00.000Z' }))).status, 400);
    assert.equal(oferta(vendedor, demanda({ expira_em: '2999-01-01T00:00:00.000Z' })).status, 'ENVIADA');
  } finally { t.fechar(); }
});

test('trava: demanda só para convidados exige convidados e recusa os outros vendedores', () => {
  const { t, vendedor, demanda, oferta } = base();
  try {
    assert.equal(erroDe(() => demanda({ visibilidade: 'CONVIDADOS' })).status, 400);
    const d = demanda({ visibilidade: 'CONVIDADOS', convidados: 'u-outro, u-outro; u-vend' });
    assert.equal(d.convidados, 'u-outro,u-vend');
    assert.equal(oferta(vendedor, d).status, 'ENVIADA');
    const d2 = demanda({ visibilidade: 'CONVIDADOS', convidados: 'u-outro' });
    assert.equal(erroDe(() => oferta(vendedor, d2)).status, 403);
  } finally { t.fechar(); }
});

test('T71c trava: só o dono da demanda marca as ofertas como vistas; ENVIADA passa a VISTA e ainda se aceita', () => {
  const { t, dono, vendedor, demanda, oferta } = base();
  try {
    const d = demanda();
    const o = oferta(vendedor, d);
    assert.equal(o.status, 'ENVIADA');
    assert.equal(erroDe(() => t.registros.executarAcao(vendedor, 'quero_demandas', d.id, 'marcar_ofertas_vistas')).status, 403);
    assert.equal(t.registros.obter(vendedor, 'quero_ofertas', o.id).status, 'ENVIADA');
    t.registros.executarAcao(dono, 'quero_demandas', d.id, 'marcar_ofertas_vistas');
    assert.equal(t.registros.obter(dono, 'quero_ofertas', o.id).status, 'VISTA');
    t.registros.executarAcao(dono, 'quero_demandas', d.id, 'marcar_ofertas_vistas');
    assert.equal(t.registros.obter(dono, 'quero_ofertas', o.id).status, 'VISTA');
    // tipo-unknown: acesso ao serviço quero só em teste
    (t as unknown as { quero: { aceitarOferta(u: unknown, id: string): unknown } }).quero.aceitarOferta(dono, o.id);
    assert.equal(t.registros.obter(dono, 'quero_ofertas', o.id).status, 'ACEITE');
  } finally { t.fechar(); }
});
