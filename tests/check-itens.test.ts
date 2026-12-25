// Itens do Check Diário (réplica de CheckItem do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { statusDoItem, estoqueMenorQueFrente, calcularScoreVisita, semaforoDeScore, interpretarPrecoKz, hashBlocoItem, sha256Texto } from '../src/modulos/campo/checkitens.ts';
import { createHash } from 'node:crypto';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const HOJE = '2026-12-07';

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id, colaborador_id: p2.id };
  const visita = r.criar(promotor1, 'visitas', { loja_id: loja.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'GPS fraco', distancia_loja_m: 0, dentro_raio: true });
  const ficha = r.criar(promotor1, 'checks_diarios', { visita_id: visita.id });
  return { ...t, r, loja, promotor1, promotor2, p1, ficha, base: { check_diario_id: ficha.id, produto: 'Leite 1L', estoque_qtd: 10, frente: 4 } };
}

test('trava: regras puras — estado por validade, ruptura, baixo e abastecido', () => {
  assert.equal(statusDoItem(10, 4, '2026-12-06', HOJE), 'VENCIDO');
  assert.equal(statusDoItem(10, 4, '2026-12-07', HOJE), 'PROXIMO_VENCIMENTO');
  assert.equal(statusDoItem(10, 4, '2026-12-14', HOJE), 'PROXIMO_VENCIMENTO');
  assert.equal(statusDoItem(10, 4, '2026-12-15', HOJE), 'ABASTECIDO');
  assert.equal(statusDoItem(0, 0, null, HOJE), 'RUPTURA_TOTAL');
  assert.equal(statusDoItem(4, 4, null, HOJE), 'BAIXO');
  assert.equal(statusDoItem(0, 0, '2026-12-01', HOJE), 'VENCIDO', 'validade tem prioridade sobre a ruptura');
  assert.equal(statusDoItem(0, 0, null, HOJE, 'OFF'), 'OFF');
  assert.equal(estoqueMenorQueFrente(3, 4), true);
  assert.equal(estoqueMenorQueFrente(4, 4), false);
});

test('trava: pontuação e semáforo da visita; preço em Kz inteiros', () => {
  assert.equal(calcularScoreVisita([{ produto: '' }, { produto: 'x', preco_rejeitado: true }, { produto: 'y', frente: 2, status: 'RUPTURA_TOTAL' }], 1), 100 - 15 - 10 - 20 - 10);
  assert.equal(calcularScoreVisita(Array.from({ length: 10 }, () => ({ produto: '' }))), 0);
  assert.deepEqual([80, 79, 50, 49].map(semaforoDeScore), ['verde', 'amarelo', 'amarelo', 'vermelho']);
  assert.deepEqual(interpretarPrecoKz('1.350', 0), { valor: 1350, confirmar: false });
  assert.deepEqual(interpretarPrecoKz('1,35', 1350), { valor: 1350, confirmar: true });
  assert.equal(interpretarPrecoKz('abc', 1350).invalido, true);
});

test('trava: stock inclui a frente (stock < frente é recusado); o estado vem do servidor', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, estoque_qtd: 3, frente: 4 })).detalhes.erros.estoque_qtd);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, estoque_qtd: 0, frente: 2 })).detalhes.erros.estoque_qtd);
    const i = t.r.criar(t.promotor1, 'check_itens', { ...t.base, status: 'VENCIDO' });
    assert.equal(i.status, 'ABASTECIDO');
    assert.equal(t.r.atualizar(t.promotor1, 'check_itens', i.id, { estoque_qtd: 0, frente: 0 }).status, 'RUPTURA_TOTAL');
    assert.equal(t.r.atualizar(t.promotor1, 'check_itens', i.id, { estoque_qtd: 4, frente: 4 }).status, 'BAIXO');
    assert.equal(t.r.atualizar(t.promotor1, 'check_itens', i.id, { estoque_qtd: 9, frente: 4, validade: '2020-01-01' }).status, 'VENCIDO');
  } finally { t.fechar(); }
});

test('trava: produto obrigatório e preço em Kz inteiros', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, produto: '' })).detalhes.erros.produto);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, preco: 1.35 })).detalhes.erros.preco);
    assert.equal(t.r.criar(t.promotor1, 'check_itens', { ...t.base, preco: 1350 }).preco, 1350);
  } finally { t.fechar(); }
});

test('trava: loja e colaborador vêm da ficha; a ficha não muda; ficha de outra pessoa é recusada', () => {
  const t = cenario();
  try {
    const outra = t.r.criar(t.gestor1, 'lojas', { nome: 'Outra' });
    const i = t.r.criar(t.promotor1, 'check_itens', { ...t.base, loja_id: outra.id, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(i.loja_id, t.loja.id);
    assert.equal(i.colaborador_id, t.p1.id);
    assert.ok(erroDe(() => t.r.criar(t.promotor2, 'check_itens', t.base)).detalhes.erros.check_diario_id);
    assert.match(erroDe(() => t.r.atualizar(t.promotor1, 'check_itens', i.id, { check_diario_id: 'outra' })).detalhes.erros.check_diario_id ?? '', /não se altera/);
  } finally { t.fechar(); }
});

test('trava: um item por produto e ficha; reenvio (client_write_id) não duplica', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'check_itens', { ...t.base, client_write_id: 'w-1' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, client_write_id: 'w-1', produto: 'Outro' })));
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', t.base)));
    assert.equal(t.r.listar(t.promotor1, 'check_itens').total, 1);
  } finally { t.fechar(); }
});

test('trava: o promotor só vê os seus itens; cliente só lê', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'check_itens', t.base);
    assert.equal(t.r.listar(t.promotor2, 'check_itens').total, 0);
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(t.r.listar(cliente, 'check_itens').total, 1);
    assert.ok(erroDe(() => t.r.criar(cliente, 'check_itens', t.base)));
  } finally { t.fechar(); }
});

test('trava: origem do ajuste carimba quem e quando no servidor; hash do bloco é do servidor e recusa o mesmo bloco', () => {
  const t = cenario();
  try {
    const i = t.r.criar(t.promotor1, 'check_itens', { ...t.base, origem_ajuste: 'CONTAGEM', ajuste_por: 'outro', ajuste_em: '2020-01-01', hash_bloco: 'x' });
    assert.equal(i.origem_ajuste, 'CONTAGEM');
    assert.equal(i.ajuste_por, t.promotor1.nome);
    assert.notEqual(i.ajuste_em, '2020-01-01');
    assert.equal(i.hash_bloco, hashBlocoItem({ ...t.base, loja_id: t.loja.id }));
    const normal = t.r.criar(t.promotor1, 'check_itens', { ...t.base, produto: 'Pão' });
    assert.equal(normal.ajuste_por ?? null, null);
    assert.notEqual(normal.hash_bloco, i.hash_bloco);
    assert.equal(t.r.atualizar(t.promotor1, 'check_itens', i.id, { origem_ajuste: null }).ajuste_em ?? null, null);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, origem_ajuste: 'XPTO' })));
  } finally { t.fechar(); }
});

test('trava: SHA-256 próprio igual ao do Node (vazio, curto e mais de um bloco)', () => {
  for (const s of ['', 'abc', 'Leite 1L|ç', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(200)]) assert.equal(sha256Texto(s), createHash('sha256').update(s).digest('hex'));
});

test('trava: o mesmo bloco reenviado (outro client_write_id) é recusado, mesmo com o item original arquivado', () => {
  const t = cenario();
  try {
    const i = t.r.criar(t.promotor1, 'check_itens', { ...t.base, preco: 900, client_write_id: 'w-a' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, preco: 900, client_write_id: 'w-b' })).detalhes.erros.hash_bloco, 'bloco idêntico recusado pelo hash');
    t.r.arquivar(t.gestor1, 'check_itens', i.id);
    const erros = erroDe(() => t.r.criar(t.promotor1, 'check_itens', { ...t.base, preco: 900, client_write_id: 'w-c' })).detalhes.erros;
    assert.ok(erros.hash_bloco, 'o original arquivado continua a travar o mesmo bloco');
    assert.ok(t.r.criar(t.promotor1, 'check_itens', { ...t.base, produto: 'Outro', preco: 900, client_write_id: 'w-d' }).hash_bloco !== i.hash_bloco, 'bloco diferente passa');
  } finally { t.fechar(); }
});

test('trava: fora_sortido só do servidor — loja com sortido ligado, loja > rede, produto do catálogo', () => {
  const c = cenario();
  const { r, gestor1, promotor1, ficha } = c;
  const dentro = r.criar(gestor1, 'produtos', { nome: 'Leite dentro', sku: 'LD1', preco_kz: 100 });
  const fora = r.criar(gestor1, 'produtos', { nome: 'Leite fora', sku: 'LF1', preco_kz: 100 });
  const item = (p: { id: string }, extra = {}) => r.criar(promotor1, 'check_itens', { check_diario_id: ficha.id, produto_id: p.id, produto: 'Leite ' + p.id.slice(0, 6), estoque_qtd: 10, frente: 1, ...extra });
  // Loja sem usa_sortido: nunca marca, mesmo com sortido definido e mesmo se o cliente enviar true.
  r.criar(c.admin, 'sortido_rede', { empresa_id: c.emp1.id, loja_id: c.loja.id, produto_id: dentro.id });
  assert.equal(item(fora, { fora_sortido: true }).fora_sortido, false);
  // Com usa_sortido: o produto fora do sortido da loja é marcado; o que está dentro não.
  r.atualizar(gestor1, 'lojas', c.loja.id, { usa_sortido: true });
  const o = item(dentro);
  assert.equal(o.fora_sortido, false);
  const f = r.criar(promotor1, 'check_itens', { check_diario_id: ficha.id, produto_id: fora.id, produto: 'Leite fora 2', estoque_qtd: 5, frente: 1, fora_sortido: false });
  assert.equal(f.fora_sortido, true);
  // Produto livre (sem produto do catálogo) nunca é marcado.
  assert.equal(r.criar(promotor1, 'check_itens', { check_diario_id: ficha.id, produto: 'Avulso', estoque_qtd: 5, frente: 1 }).fora_sortido, false);  // Issue #474: editar outro campo de um item antigo mantém a marca do dia da visita, mesmo com o sortido mudado.
  r.atualizar(gestor1, 'lojas', c.loja.id, { usa_sortido: false });
  assert.equal(r.atualizar(promotor1, 'check_itens', f.id, { estoque_qtd: 6 }).fora_sortido, true, 'edição mantém a marca gravada');
  // Trocar o produto recalcula (com o sortido ligado outra vez, o produto de dentro desmarca; o de fora marca).
  r.atualizar(gestor1, 'lojas', c.loja.id, { usa_sortido: true });
  assert.equal(r.atualizar(promotor1, 'check_itens', f.id, { produto_id: dentro.id }).fora_sortido, false, 'trocar o produto recalcula');
});
