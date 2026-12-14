// T33 — Botão do Pânico (PanicRequest do Base44): valores do servidor, carteira bloqueada, estados que só avançam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { carteiraBloqueiaPanico, percentValida, transicaoPermitida } from '../src/modulos/organizacao/panico.ts';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi; // tipo-unknown: qualquer função de teste

const pedido = { loja_nome: 'Loja Central', produto: 'Nocal 330ml', photo_url: 'https://x/foto.jpg' };

test('regras puras: transições, carteira bloqueada e percentagem', () => {
  assert.ok(transicaoPermitida('novo', 'atribuido')); assert.ok(transicaoPermitida('em_curso', 'resolvido')); assert.ok(transicaoPermitida('atribuido', 'cancelado'));
  assert.ok(!transicaoPermitida('novo', 'resolvido')); assert.ok(!transicaoPermitida('resolvido', 'novo')); assert.ok(!transicaoPermitida('cancelado', 'atribuido'));
  assert.ok(carteiraBloqueiaPanico({ estado: 'bloqueado' })); assert.ok(!carteiraBloqueiaPanico({ estado: 'aviso' })); assert.ok(!carteiraBloqueiaPanico(null));
  assert.ok(percentValida(98)); assert.ok(!percentValida(101)); assert.ok(!percentValida('9'));
});

test('trava: pedido nasce novo com valores, gerente e cliente do servidor; foto e produto obrigatórios', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pedidos_panico', { ...pedido, status: 'resolvido', price_charged: 1, promoter_bonus: 1, manager_name: 'Outro', cliente_id: t.emp2.id });
    assert.equal(p.status, 'novo'); assert.equal(p.price_charged, 15000); assert.equal(p.promoter_bonus, 5000); assert.equal(p.before_percent, 40);
    assert.equal(p.manager_name, 'Gestor 1'); assert.equal(p.cliente_id, t.emp1.id); assert.equal(p.cliente_nome, t.emp1.nome);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pedidos_panico', { ...pedido, photo_url: '' })).detalhes?.erros.photo_url);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pedidos_panico', { ...pedido, produto: '' })).detalhes?.erros.produto);
  } finally { t.fechar(); }
});

test('trava: carteira bloqueada do cliente recusa o pânico; com saldo passa', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'pedidos_panico', pedido)).status, 409);
    const c = t.store.todos('carteiras_cliente')[0]!;
    t.registros.atualizar(t.admin, 'carteiras_cliente', String(c.id), {}, { porServico: true, definir: { saldo_kz: 100000, estado: 'ativo' } });
    assert.equal(t.registros.criar(t.gestor1, 'pedidos_panico', pedido).status, 'novo');
  } finally { t.fechar(); }
});

test('trava: estado só avança, resolver exige promotor, foto depois e % depois; resolvido não se altera nem arquiva', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pedidos_panico', pedido);
    const id = String(p.id);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'resolvido' })).status, 409);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'atribuido' })).detalhes?.erros.assigned_promoter_id);
    const col = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Promotor Zé', empresa_id: t.emp1.id });
    const a = t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'atribuido', assigned_promoter_id: col.id });
    assert.equal(a.assigned_promoter_name, 'Promotor Zé');
    t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'em_curso' });
    const e = erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'resolvido' }));
    assert.ok(e.detalhes?.erros.photo_after_url && e.detalhes.erros.after_percent);
    const r = t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { status: 'resolvido', photo_after_url: 'https://x/depois.jpg', after_percent: 98, resultado_kz: 120000 });
    assert.equal(r.status, 'resolvido'); assert.ok(r.resolved_at);
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, { notes: 'x' })).status, 409);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'pedidos_panico', id)).status, 422);
  } finally { t.fechar(); }
});
