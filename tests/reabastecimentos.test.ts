// Reabastecimento e conquista de espaço (réplica de Reabastecimento/ReabastecimentoPanel do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { conquistaSemProva } from '../src/modulos/campo/reabastecimento.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const FOTO = 'https://exemplo.ao/foto.jpg';

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Repositora', funcao: 'REPOSITOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Repositor', funcao: 'REPOSITOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
  const produto2 = r.criar(gestor1, 'produtos', { nome: 'Arroz 1kg', ean: '5601234567801' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id, colaborador_id: p2.id };
  const base = { loja_id: loja.id, produto_id: produto.id, quantidade_reposta: 12 };
  return { ...t, r, loja, produto, produto2, promotor1, promotor2, base, p1 };
}

test('trava: produto e quantidade > 0 obrigatórios; sem visita a loja é obrigatória', () => {
  const t = cenario();
  try {
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, quantidade_reposta: 0 })).detalhes.erros.quantidade_reposta ?? '', /maior que zero/);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: undefined })).detalhes.erros.produto_id);
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, loja_id: undefined })).detalhes.erros.loja_id ?? '', /loja/);
  } finally { t.fechar(); }
});

test('trava: stock, frentes e prateleiras no máximo 500', () => {
  const t = cenario();
  try {
    for (const campo of ['estoque_total', 'frente_gondola', 'prateleiras']) {
      assert.match(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, [campo]: 501 })).detalhes.erros[campo] ?? '', /Máximo: 500/);
    }
    const v = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, estoque_total: 500, frente_gondola: 0, prateleiras: 3 });
    assert.equal(v.estoque_total, 500);
    assert.equal(t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id }).estoque_total ?? null, null, 'vazio = não medido, nunca inventado');
  } finally { t.fechar(); }
});

test('trava: tipo de operação e de registo só aceitam os valores conhecidos (omissão: reposição manual)', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'reabastecimentos', t.base);
    assert.equal(v.tipo_operacao, 'REABASTECIMENTO');
    assert.equal(v.tipo_registro, 'MANUAL');
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id, tipo_operacao: 'OUTRA' })).detalhes.erros.tipo_operacao);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id, tipo_registro: 'QR' })).detalhes.erros.tipo_registro);
  } finally { t.fechar(); }
});

test('trava: data e hora são carimbadas pelo servidor, nunca pelo telemóvel, e não mudam depois', () => {
  const t = cenario();
  try {
    // Hora do telemóvel 12 h desfasada da hora UTC atual: nunca coincide com a do servidor (UTC ou Luanda, UTC+1),
    // ao contrário de uma hora fixa, que falhava quando o teste corria exatamente a essa hora.
    const horaTelemovel = `${String((new Date().getUTCHours() + 12) % 24).padStart(2, '0')}:33`;
    const v = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, data: '2020-01-01', hora: horaTelemovel });
    assert.notEqual(v.data, '2020-01-01');
    assert.match(String(v.hora), /^\d{2}:\d{2}$/);
    assert.notEqual(v.hora, horaTelemovel);
    const e = t.r.atualizar(t.promotor1, 'reabastecimentos', v.id, { quantidade_reposta: 5, data: '2020-01-01' });
    assert.equal(e.data, v.data);
    assert.equal(e.quantidade_reposta, 5);
  } finally { t.fechar(); }
});

test('trava: idempotência — reenviar com o mesmo client_id não duplica', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, client_id: 'op-1' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id, client_id: 'op-1' })));
    assert.equal(t.r.listar(t.promotor1, 'reabastecimentos').total, 1);
  } finally { t.fechar(); }
});

test('trava: ao corrigir, o produto não se altera (arquiva-se e regista-se de novo)', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'reabastecimentos', t.base);
    assert.match(erroDe(() => t.r.atualizar(t.promotor1, 'reabastecimentos', v.id, { produto_id: t.produto2.id })).detalhes.erros.produto_id ?? '', /não se altera/);
    assert.equal(t.r.atualizar(t.promotor1, 'reabastecimentos', v.id, { produto_id: t.produto.id, quantidade_reposta: 20 }).quantidade_reposta, 20);
  } finally { t.fechar(); }
});

test('trava: conquista — confirmação só existe na conquista; sem as duas fotos fica sinalizada', () => {
  const t = cenario();
  try {
    const rep = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, conquista_confirmada: true });
    assert.equal(rep.conquista_confirmada ?? null, null, 'reposição nunca guarda confirmação');
    const sem = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id, tipo_operacao: 'CONQUISTA_ESPACO', conquista_confirmada: true, foto_antes: FOTO });
    assert.equal(sem.conquista_confirmada, true);
    assert.equal(conquistaSemProva(sem), true, 'falta a foto depois');
    assert.equal(conquistaSemProva({ ...sem, foto_depois: FOTO }), false);
    assert.equal(conquistaSemProva({ ...sem, conquista_confirmada: false }), false);
  } finally { t.fechar(); }
});

test('trava: com visita, a loja e o colaborador vêm da visita; visita de outra pessoa é recusada', () => {
  const t = cenario();
  try {
    const outraLoja = t.r.criar(t.gestor1, 'lojas', { nome: 'Outra loja' });
    const visita = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'GPS fraco', distancia_loja_m: 0, dentro_raio: true });
    const v = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, loja_id: outraLoja.id, visita_id: visita.id, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(v.loja_id, t.loja.id);
    assert.equal(v.colaborador_id, t.p1.id);
    assert.ok(erroDe(() => t.r.criar(t.promotor2, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id, visita_id: visita.id })).detalhes.erros.visita_id);
  } finally { t.fechar(); }
});

test('trava: o promotor grava em seu nome e só vê as suas linhas; sem ficha não grava; cliente só lê', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(v.colaborador_id, t.p1.id);
    assert.equal(t.r.listar(t.promotor2, 'reabastecimentos').total, 0);
    assert.equal(t.r.listar(t.promotor1, 'reabastecimentos').total, 1);
    assert.match(erroDe(() => t.r.criar({ ...t.promotor1, colaborador_id: null }, 'reabastecimentos', t.base)).detalhes.erros.colaborador_id ?? '', /ficha de colaborador/);
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(cliente, 'reabastecimentos', { ...t.base, produto_id: t.produto2.id })));
    assert.equal(t.r.listar(cliente, 'reabastecimentos').total, 1);
  } finally { t.fechar(); }
});

test('trava: isolamento — loja de outra empresa é recusada', () => {
  const t = cenario();
  try {
    const lojaOutra = t.r.criar(t.admin, 'lojas', { nome: 'Loja Alheia', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'reabastecimentos', { ...t.base, loja_id: lojaOutra.id })));
  } finally { t.fechar(); }
});
