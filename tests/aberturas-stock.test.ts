// T56f — recurso kubuka_aberturas_stock: aplicar a abertura de stock no servidor (réplica de oliveAbertura.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const conta = r.criar(t.admin, 'contas_contratantes', { empresa_id: t.emp1.id, nome: 'Conta Um', status: 'ATIVO' });
  const p1 = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const p2 = r.criar(t.gestor1, 'produtos', { nome: 'Arroz 1kg', sku: 'ARROZ1', ean: '5601234567895', preco_kz: 900 });
  const lote = (extra = {}) => r.criar(t.gestor1, 'kubuka_aberturas_stock', {
    lote_id: 'ABERT-2026-12-A', conta_contratante_id: conta.id, data_referencia: '2026-12-01', armazem_ref: 'ARM-VIANA',
    linhas: JSON.stringify([{ sku: 'FULA1L', quantidade: 100 }, { sku: 'ARROZ1', quantidade: 40 }]), total_un: 140, ...extra,
  });
  const aplicar = (id: string, usuario: typeof t.gestor1 = t.gestor1) => r.executarAcao(usuario, 'kubuka_aberturas_stock', id, 'aplicar');
  const saldo = (id: string) => t.store.obter('produtos', id)?.saldo_abertura_un ?? null;
  return { ...t, r, conta, p1, p2, lote, aplicar, saldo };
}

test('trava: o lote nasce NAO_APLICADO, o total tem de bater com as linhas e o lote_id é único', () => {
  const t = cenario();
  try {
    const l = t.lote({ status: 'CONCLUIDA', linhas_aplicadas: 9 });
    assert.equal(l.status, 'NAO_APLICADO'); assert.equal(Number(l.linhas_aplicadas), 0);
    assert.ok(erroDe(() => t.lote({ lote_id: 'ABERT-2026-12-B', total_un: 5 })).status >= 400);
    assert.ok(erroDe(() => t.lote()).status >= 400);
    assert.ok(erroDe(() => t.lote({ lote_id: 'ABERT-2026-12-C', linhas: 'não é json' })).status >= 400);
  } finally { t.fechar(); }
});

test('aplicar escreve só o saldo de abertura, sem movimentos; repetir é recusado e o lote aplicado não se altera', () => {
  const t = cenario();
  try {
    const l = t.lote();
    const antes = t.store.todos('kubuka_movimentos_stock').length;
    t.aplicar(l.id);
    const r = t.store.obter('kubuka_aberturas_stock', l.id)!;
    assert.equal(r.status, 'CONCLUIDA'); assert.equal(Number(r.linhas_aplicadas), 2);
    assert.equal(t.saldo(t.p1.id), 100); assert.equal(t.saldo(t.p2.id), 40);
    assert.equal(t.store.todos('kubuka_movimentos_stock').length, antes);
    assert.ok(erroDe(() => t.aplicar(l.id)).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'kubuka_aberturas_stock', l.id, { armazem_ref: 'ARM-OUTRO' })).status >= 400);
    assert.equal(erroDe(() => t.r.arquivar(t.admin, 'kubuka_aberturas_stock', l.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: SKU já aberto por outro lote, SKU inexistente, movimento anterior à data e perfil sem permissão recusam e nada fica gravado', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.aplicar(t.lote({ lote_id: 'ABERT-2026-12-X' }).id, t.promotor1)).status >= 400, true);
    t.aplicar(t.lote().id);
    const outro = t.lote({ lote_id: 'ABERT-2026-12-B', linhas: JSON.stringify([{ sku: 'FULA1L', quantidade: 100 }]), total_un: 100 });
    assert.equal(erroDe(() => t.aplicar(outro.id)).status, 409);
    const semSku = t.lote({ lote_id: 'ABERT-2026-12-C', linhas: JSON.stringify([{ sku: 'NAOEXISTE', quantidade: 3 }]), total_un: 3 });
    assert.equal(erroDe(() => t.aplicar(semSku.id)).status, 409);
    assert.equal(t.store.obter('kubuka_aberturas_stock', semSku.id)?.status, 'NAO_APLICADO');
  } finally { t.fechar(); }
});

test('trava: movimento anterior à data de referência recusa a abertura (contaria duas vezes)', () => {
  const t = cenario();
  try {
    const armazem = t.r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
    t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: t.p1.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 5, em: '2026-11-01T10:00:00.000Z' });
    const l = t.lote();
    assert.equal(erroDe(() => t.aplicar(l.id)).status, 409);
    assert.equal(t.saldo(t.p1.id), null);
  } finally { t.fechar(); }
});
