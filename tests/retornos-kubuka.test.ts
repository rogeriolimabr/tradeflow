// T57b — recurso kubuka_retornos (réplica de RetornoMercadoria/entregaOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  (t as unknown as { quero: { criarPedido(u: unknown, d: unknown): unknown } }).quero.criarPedido(t.gestor1, { request_id: 'req-retorno', canal: 'WHATSAPP', cliente: { nome: 'Salão Bermar', telefone: '923 000 111' }, itens: [{ codigo: 'FULA1L', quantidade: 3 }] });
  const entrega = r.listar(t.gestor1, 'kubuka_entregas').itens[0] as { id: string };
  const retorno = (extra = {}) => r.criar(t.gestor1, 'kubuka_retornos', { entrega_id: entrega.id, quantidade: 10, ...extra });
  const receber = (id: string, quantidade: number, condicao: string, usuario = t.gestor1) => {
    r.atualizar(usuario, 'kubuka_retornos', id, { rececao_quantidade: quantidade, rececao_condicao: condicao });
    return r.executarAcao(usuario, 'kubuka_retornos', id, 'receber');
  };
  const estado = (id: string) => t.store.obter('kubuka_retornos', id);
  return { ...t, r, retorno, receber, estado };
}

test('trava: o retorno nasce PENDENTE com tudo a zero (o cliente não escolhe estado nem quantidades) e exige entrega existente', () => {
  const t = cenario();
  try {
    const g = t.retorno({ status: 'RECEBIDA', quantidade_recebida: 10, quantidade_retida_un: 5 });
    assert.equal(g.status, 'PENDENTE'); assert.equal(Number(g.quantidade_recebida), 0); assert.equal(Number(g.quantidade_retida_un), 0);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_retornos', { entrega_id: 'inexistente', quantidade: 1 })).status >= 400);
    assert.ok(erroDe(() => t.retorno({ quantidade: 0 })).status >= 400);
    assert.equal(erroDe(() => t.r.arquivar(t.admin, 'kubuka_retornos', g.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: receber conforme disponibiliza; danificada fica retida com alerta de quarentena; condição é obrigatória', () => {
  const t = cenario();
  try {
    const a = t.retorno();
    assert.ok(erroDe(() => t.receber(a.id, 4, '')).status >= 400);
    t.receber(a.id, 4, 'CONFORME');
    assert.equal(t.estado(a.id)?.status, 'RECEBIDA_PARCIAL'); assert.equal(Number(t.estado(a.id)?.quantidade_disponibilizada_un), 4);
    t.receber(a.id, 6, 'DANIFICADA');
    const e = t.estado(a.id);
    assert.equal(e?.status, 'RECEBIDA'); assert.equal(Number(e?.quantidade_retida_un), 6); assert.equal(e?.condicao, 'MISTA');
    const alertas = t.r.listar(t.gestor1, 'kubuka_alertas', { tipo: 'QUARENTENA_PENDENTE' }).itens;
    assert.equal(alertas.length, 1); assert.equal(alertas[0]?.entidade_id, a.id);
  } finally { t.fechar(); }
});

test('trava: não há dupla receção nem receção acima do que falta; a quantidade a devolver não muda depois', () => {
  const t = cenario();
  try {
    const a = t.retorno();
    assert.equal(erroDe(() => t.receber(a.id, 11, 'CONFORME')).status, 409);
    t.receber(a.id, 10, 'CONFORME');
    assert.equal(erroDe(() => t.receber(a.id, 1, 'CONFORME')).status, 403, 'já recebida: a ação deixa de existir');
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'kubuka_retornos', a.id, { quantidade: 20 })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: inspeção só com mercadoria retida, por gestão/supervisão; o conforme não passa da retida', () => {
  const t = cenario();
  try {
    const a = t.retorno();
    t.receber(a.id, 10, 'CONFORME');
    t.r.atualizar(t.gestor1, 'kubuka_retornos', a.id, { inspecao_condicao: 'CONFORME', inspecao_conforme: 3 });
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'kubuka_retornos', a.id, 'inspecionar')).status, 403, 'sem retida não há inspeção');
    const b = t.retorno();
    t.receber(b.id, 10, 'NAO_CONFERIDA');
    t.r.atualizar(t.gestor1, 'kubuka_retornos', b.id, { inspecao_condicao: 'MISTA', inspecao_conforme: 50 });
    t.r.executarAcao(t.gestor1, 'kubuka_retornos', b.id, 'inspecionar');
    const e = t.estado(b.id);
    assert.equal(Number(e?.quantidade_conforme_inspecionada), 10); assert.equal(e?.inspetor_user_id, 'u-g1'); assert.ok(e?.inspecionada_em);
  } finally { t.fechar(); }
});

test('trava: só o conforme recebido repõe stock (movimento DEVOLUCAO no local de saída); o retido não, e o produto vem da entrega', () => {
  const t = cenario();
  try {
    const a = t.retorno({ quantidade: 3 });
    assert.ok(t.estado(a.id)?.produto_id, 'produto derivado da entrega com um só produto');
    const saldo = () => t.r.listar(t.gestor1, 'kubuka_movimentos_stock', { tipo: 'DEVOLUCAO' }).itens;
    t.receber(a.id, 1, 'DANIFICADA');
    assert.equal(saldo().length, 0, 'danificada não repõe stock');
    t.receber(a.id, 2, 'CONFORME');
    const m = saldo();
    assert.equal(m.length, 1); assert.equal(Number(m[0]?.quantidade), 2); assert.equal(m[0]?.origem_id, a.id);
    assert.ok(erroDe(() => t.retorno({ produto_id: 'inexistente' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: libertar quarentena — só em ambiente de teste (real 423), outra pessoa que não o inspetor, só o conforme inspecionado; repõe stock uma vez', () => {
  const t = cenario();
  try {
    const dev = () => t.r.listar(t.gestor1, 'kubuka_movimentos_stock', { tipo: 'DEVOLUCAO' }).itens;
    const real = t.retorno({ quantidade: 4 });
    t.receber(real.id, 4, 'NAO_CONFERIDA');
    t.r.atualizar(t.gestor1, 'kubuka_retornos', real.id, { inspecao_condicao: 'CONFORME', inspecao_conforme: 4 });
    t.r.executarAcao(t.gestor1, 'kubuka_retornos', real.id, 'inspecionar');
    t.r.atualizar(t.admin, 'kubuka_retornos', real.id, { liberacao_quantidade: 4 });
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'kubuka_retornos', real.id, 'libertar')).status, 423, 'dados reais: bloqueado');

    const a = t.retorno({ quantidade: 4, ambiente: 'teste' });
    t.receber(a.id, 4, 'NAO_CONFERIDA');
    assert.equal(dev().length, 0, 'retido não repõe stock');
    t.r.atualizar(t.gestor1, 'kubuka_retornos', a.id, { inspecao_condicao: 'MISTA', inspecao_conforme: 3 });
    t.r.executarAcao(t.gestor1, 'kubuka_retornos', a.id, 'inspecionar');
    t.r.atualizar(t.gestor1, 'kubuka_retornos', a.id, { liberacao_quantidade: 3 });
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'kubuka_retornos', a.id, 'libertar')).status, 409, 'quem inspecionou não liberta');
    t.r.atualizar(t.admin, 'kubuka_retornos', a.id, { liberacao_quantidade: 4 });
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'kubuka_retornos', a.id, 'libertar')).status, 409, 'acima do conforme inspecionado');
    t.r.atualizar(t.admin, 'kubuka_retornos', a.id, { liberacao_quantidade: 3 });
    t.r.executarAcao(t.admin, 'kubuka_retornos', a.id, 'libertar');
    const e = t.estado(a.id);
    assert.equal(Number(e?.quantidade_retida_un), 1); assert.equal(Number(e?.quantidade_liberada_un), 3); assert.equal(Number(e?.quantidade_disponibilizada_un), 3);
    assert.equal(dev().length, 1); assert.equal(Number(dev()[0]?.quantidade), 3);
    assert.ok(erroDe(() => t.r.executarAcao(t.admin, 'kubuka_retornos', a.id, 'libertar')).status >= 400, 'sem conforme por libertar');
    assert.equal(dev().length, 1);
  } finally { t.fechar(); }
});

test('trava: atribuir o responsável pelo transporte — só admin/gestor, motivo ≥ 5, utilizador ativo da mesma empresa', () => {
  const t = cenario();
  try {
    const a = t.retorno();
    const colega = t.r.criar(t.admin, 'usuarios', { nome: 'Motorista Zé', email: 'ze@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const outra = t.r.criar(t.admin, 'usuarios', { nome: 'Outra Empresa', email: 'oe@x.ao', papel: 'promotor', empresa_id: t.emp2.id });
    const atribuir = (id: string, motivo: string, quem = t.gestor1) => {
      t.r.atualizar(quem, 'kubuka_retornos', a.id, { atribuicao_responsavel_id: id, atribuicao_motivo: motivo });
      return t.r.executarAcao(quem, 'kubuka_retornos', a.id, 'atribuir_transporte');
    };
    assert.equal(t.estado(a.id)?.responsabilidade_status, 'POR_ATRIBUIR');
    assert.equal(erroDe(() => atribuir(colega.id, 'abc')).status, 400);
    assert.equal(erroDe(() => atribuir('inexistente', 'Motorista da rota')).status, 400);
    assert.equal(erroDe(() => atribuir(outra.id, 'Motorista da rota')).status, 400, 'de outra empresa');
    atribuir(colega.id, 'Motorista da rota');
    assert.equal(t.estado(a.id)?.responsabilidade_status, 'ATRIBUIDA'); assert.equal(t.estado(a.id)?.responsavel_user_id, colega.id);
  } finally { t.fechar(); }
});
