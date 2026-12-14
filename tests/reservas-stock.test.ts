// T56j — reservas no livro de movimentos (réplica de mapearEfeitoStock do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(abertura: number | null = 10) {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  const local = r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  if (abertura !== null) r.criar(gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: local.id, tipo: 'SALDO_ABERTURA', quantidade: abertura });
  let n = 0;
  // só o servidor grava reservas (origem preenchida), como o QUERO faz
  const mov = (tipo: string, quantidade: number) => r.criar(gestor1, 'kubuka_movimentos_stock', { empresa_id: gestor1.empresa_id, produto_id: produto.id, local_id: local.id, tipo, quantidade }, {
    porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'teste', origem_id: `linha-${++n}` },
  });
  const posicao = () => ({ ...(t.store.db.prepare('SELECT fisico, reservado, disponivel FROM kubuka_posicoes WHERE produto_id = ? AND local_id = ?').get(produto.id, local.id) as { fisico: number | null; reservado: number; disponivel: number | null }) });
  const saldo = () => (t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ? AND local_id = ?').get(produto.id, local.id) as { saldo: number | null }).saldo;
  return { ...t, r, produto, local, mov, posicao, saldo };
}

test('cenário do Base44: abertura 10, reserva 3, expedição 2, devolução 1 → físico 9, reservado 1, disponível 8', () => {
  const t = cenario(10);
  try {
    t.mov('RESERVA', 3); t.mov('SAIDA_VENDA', 2); t.mov('RESERVA_LIBERACAO', 2); t.mov('DEVOLUCAO', 1);
    assert.deepEqual(t.posicao(), { fisico: 9, reservado: 1, disponivel: 8 });
    assert.equal(t.saldo(), 9); // a vista de saldos é só o físico
  } finally { t.fechar(); }
});

test('trava: reservar só até ao disponível; libertar só até ao reservado', () => {
  const t = cenario(10);
  try {
    t.mov('RESERVA', 8);
    assert.match(String(erroDe(() => t.mov('RESERVA', 3)).message ?? ''), /insuficiente|reservar/i);
    assert.ok(erroDe(() => t.mov('RESERVA_LIBERACAO', 9)).status >= 400);
    t.mov('RESERVA_LIBERACAO', 8);
    assert.deepEqual(t.posicao(), { fisico: 10, reservado: 0, disponivel: 10 });
  } finally { t.fechar(); }
});

test('trava: sem contagem de abertura o saldo é desconhecido e reservar não bloqueia; libertar sem reserva é recusado', () => {
  const t = cenario(null);
  try {
    t.mov('RESERVA', 4);
    assert.deepEqual(t.posicao(), { fisico: null, reservado: 4, disponivel: null });
    assert.equal(t.saldo(), null);
    assert.ok(erroDe(() => t.mov('RESERVA_LIBERACAO', 5)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pessoa não regista reservas à mão e o mesmo item não reserva duas vezes', () => {
  const t = cenario(10);
  try {
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 })).status >= 400);
    t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { empresa_id: t.gestor1.empresa_id, produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 }, { porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'x', origem_id: 'mesmo' } });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_movimentos_stock', { empresa_id: t.gestor1.empresa_id, produto_id: t.produto.id, local_id: t.local.id, tipo: 'RESERVA', quantidade: 1 }, { porServico: true, definir: { origem_modulo: 'QUERO', origem_tipo: 'x', origem_id: 'mesmo' } })).status >= 400);
  } finally { t.fechar(); }
});
