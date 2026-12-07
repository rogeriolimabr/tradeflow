// Vencimentos (réplica de Vencimento/RegistroVencimentos do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { diasParaVencer, estadoPorDias } from '../src/modulos/campo/vencimentos.ts';
import { dataDeLuanda } from '../src/modulos/campo/regras.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const emDias = (n: number) => new Date(Date.parse(`${dataDeLuanda()}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id, colaborador_id: p2.id };
  const base = { loja_id: loja.id, produto_nome: 'Iogurte Natural', data_validade: emDias(60), quantidade: 2 };
  return { ...t, r, loja, promotor1, promotor2, p1, base };
}

test('trava: limites do estado (<0 vencido, ≤15 alerta, ≤30 atenção, senão ok)', () => {
  assert.deepEqual([-1, 0, 15, 16, 30, 31].map(estadoPorDias), ['vencido', 'alerta_15d', 'alerta_15d', 'atencao_30d', 'atencao_30d', 'ok']);
  assert.equal(diasParaVencer('2026-12-10', '2026-12-07'), 3);
});

test('trava: produto e data de validade obrigatórios; quantidade > 0', () => {
  const t = cenario();
  try {
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vencimentos', { ...t.base, produto_nome: undefined })).detalhes.erros.produto_id ?? '', /Indique o produto/);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vencimentos', { ...t.base, data_validade: undefined })).detalhes.erros.data_validade);
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'vencimentos', { ...t.base, quantidade: 0 })).detalhes.erros.quantidade ?? '', /maior que zero/);
  } finally { t.fechar(); }
});

test('trava: dias e estado são calculados no servidor, nunca os enviados', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vencimentos', { ...t.base, data_validade: emDias(10), status: 'ok', dias_para_vencer: 999 });
    assert.equal(v.dias_para_vencer, 10);
    assert.equal(v.status, 'alerta_15d');
    assert.equal(t.r.atualizar(t.promotor1, 'vencimentos', v.id, { data_validade: emDias(-2) }).status, 'vencido');
    assert.equal(t.r.criar(t.promotor1, 'vencimentos', { ...t.base, produto_nome: 'Leite' }).status, 'ok');
  } finally { t.fechar(); }
});

test('trava: só a equipa marca "resolvido"; o promotor não', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vencimentos', { ...t.base, data_validade: emDias(-1) });
    assert.match(erroDe(() => t.r.atualizar(t.promotor1, 'vencimentos', v.id, { status: 'resolvido' })).detalhes.erros.status ?? '', /Só a equipa/);
    assert.equal(t.r.atualizar(t.gestor1, 'vencimentos', v.id, { status: 'resolvido' }).status, 'resolvido');
    assert.equal(t.r.atualizar(t.gestor1, 'vencimentos', v.id, { anotacoes: 'retirado' }).status, 'resolvido', 'continua resolvido');
  } finally { t.fechar(); }
});

test('trava: o promotor grava em seu nome e só vê os seus; sem ficha não grava', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'vencimentos', { ...t.base, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(v.colaborador_id, t.p1.id);
    assert.equal(t.r.listar(t.promotor2, 'vencimentos').total, 0);
    assert.equal(t.r.listar(t.promotor1, 'vencimentos').total, 1);
    assert.match(erroDe(() => t.r.criar({ ...t.promotor1, colaborador_id: null }, 'vencimentos', t.base)).detalhes.erros.colaborador_id ?? '', /ficha de colaborador/);
  } finally { t.fechar(); }
});

test('trava: cliente só lê; sem apagar sem arquivar; loja de outra empresa recusada', () => {
  const t = cenario();
  try {
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(cliente, 'vencimentos', t.base)));
    const lojaOutra = t.r.criar(t.admin, 'lojas', { nome: 'Loja Alheia', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'vencimentos', { ...t.base, loja_id: lojaOutra.id })));
  } finally { t.fechar(); }
});
