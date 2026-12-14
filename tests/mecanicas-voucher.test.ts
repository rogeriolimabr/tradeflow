// Mecânica de vouchers (MecanicaVoucher e cowbellMecanica do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { calcularVouchers, calcularVouchersLista, errosMecanica, mapearProduto, parseValorKz } from '../src/modulos/campo/mecanica-voucher.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('vouchers: tabela por embalagem, 12g de 20 em 20, fora da mecânica e quantidade inválida', () => {
  assert.deepEqual(calcularVouchers('350g', 2), { vouchers: 4 });
  assert.deepEqual(calcularVouchers('900g_lata', 1), { vouchers: 5 });
  assert.deepEqual(calcularVouchers('12g', 45), { vouchers: 2 });
  assert.deepEqual(calcularVouchers('12g', 19), { erro: 'QUANTIDADE_INVALIDA' });
  assert.deepEqual(calcularVouchers('18g', 3), { erro: 'EMBALAGEM_FORA_DA_MECANICA' });
  assert.deepEqual(calcularVouchers('350g', 0), { erro: 'QUANTIDADE_INVALIDA' });
  assert.deepEqual(calcularVouchers('350g', 'x'), { erro: 'QUANTIDADE_INVALIDA' });
  assert.deepEqual(calcularVouchersLista([{ tipo: '350g', qtd: 1 }, { tipo: '800g', qtd: 1 }]), { vouchers: 5, embalagens: 2, detalhe: [{ tipo: '350g', qtd: 1, vouchers: 2 }, { tipo: '800g', qtd: 1, vouchers: 3 }] });
  assert.deepEqual(calcularVouchersLista([]), { erro: 'QUANTIDADE_INVALIDA' });
  assert.deepEqual(calcularVouchersLista([{ tipo: '350g', qtd: 1 }, { tipo: 'x', qtd: 1 }]), { erro: 'EMBALAGEM_FORA_DA_MECANICA' });
});

test('valor em kwanzas e produto lido na fatura', () => {
  assert.equal(parseValorKz('1.118,50'), 1118.5);
  assert.equal(parseValorKz('1,118.50'), 1118.5);
  assert.equal(parseValorKz('1,118'), 1118);
  assert.equal(parseValorKz('11,18 Kz'), 11.18);
  assert.equal(parseValorKz(null), 0);
  assert.equal(parseValorKz('abc'), 0);
  assert.equal(mapearProduto('COWBELL 350 g').tipo, '350g');
  assert.equal(mapearProduto('Choco 250g').tipo, 'choco_250g');
  assert.equal(mapearProduto('Lata 900g').tipo, '900g_lata');
  assert.equal(mapearProduto('Cowbell 18g').naMecanica, false);
  assert.equal(mapearProduto('Choco 350g').naMecanica, false);
  assert.equal(mapearProduto('').naMecanica, false);
  assert.deepEqual(errosMecanica({ embalagens_por_voucher: 1, limite_vouchers_por_participante: 0 }), {});
  assert.ok(errosMecanica({ embalagens_por_voucher: 0 }).embalagens_por_voucher);
  assert.ok(errosMecanica({ voucher_max_por_dia: -1 }).voucher_max_por_dia);
  assert.ok(errosMecanica({ limite_vouchers_por_participante: 1.5 }).limite_vouchers_por_participante);
});

test('trava: só a gestão grava; uma mecânica ativa por ação; ação fixa; nomes do servidor', () => {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Cowbell 30' });
  assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'mecanicas_voucher', { acao_id: acao.id })).status, 403);
  const m = t.registros.criar(t.gestor1, 'mecanicas_voucher', { acao_id: acao.id, acao_nome: 'X', configurado_por_nome: 'Y', embalagens_por_voucher: 2 });
  assert.equal(m.acao_nome, 'Cowbell 30');
  assert.notEqual(m.configurado_por_nome, 'Y');
  assert.ok(m.configurado_por_id);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'mecanicas_voucher', { acao_id: acao.id })).detalhes?.erros?.acao_id);
  const inativa = t.registros.criar(t.gestor1, 'mecanicas_voucher', { acao_id: acao.id, ativo: false });
  assert.equal(inativa.ativo, false);
  const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'mecanicas_voucher', String(m.id), { acao_id: outra.id })).detalhes?.erros?.acao_id);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'mecanicas_voucher', { acao_id: outra.id, embalagens_por_voucher: 0 })).status >= 400);
  assert.ok(t.registros.listar(t.promotor1, 'mecanicas_voucher', {}));
});
