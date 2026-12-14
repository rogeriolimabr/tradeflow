// T54c — recurso quero_reembolsos (réplica de Reembolso/reembolsoOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

/** Pedido confirmado de 10 000 Kz, pago e validado, com uma devolução recebida de 3 000 Kz: devido ao cliente = 3 000 Kz. */
function cenario() {
  const t = ambiente();
  const { registros: r, gestor1, admin } = t;
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1000 });
  r.criar(gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  const cliente = r.criar(gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  const pedido = (estado: 'RASCUNHO' | 'CONFIRMADO' = 'CONFIRMADO') => {
    const p = r.criar(gestor1, 'quero_pedidos', { cliente_id: cliente.id, canal: 'VENDEDOR', modalidade_pagamento: 'A_VISTA' });
    r.criar(gestor1, 'quero_pedido_itens', { pedido_id: p.id, produto_id: produto.id, quantidade: 10, preco_unitario_kz: 1000 });
    if (estado === 'CONFIRMADO') {
      r.executarAcao(gestor1, 'quero_pedidos', p.id, 'submeter');
      r.executarAcao(admin, 'quero_pedidos', p.id, 'aprovar');
      r.executarAcao(admin, 'quero_pedidos', p.id, 'confirmar');
    }
    return p;
  };
  const comDevido = (devolvido = 3000) => {
    const p = pedido();
    const v = r.criar(gestor1, 'quero_vendas', { pedido_id: p.id });
    const pg = r.criar(gestor1, 'quero_pagamentos', { pedido_id: p.id, valor: 10000, metodo: 'TRANSFERENCIA' });
    r.executarAcao(admin, 'quero_pagamentos', pg.id, 'validar');
    r.criar(admin, 'quero_eventos_venda', { empresa_id: v.empresa_id }, { porServico: true, definir: {
      venda_id: v.id, pedido_id: p.id, tipo: 'DEVOLUCAO_RECEBIDA', valor: -devolvido, mes: '2026-12', data_hora: new Date().toISOString(), responsavel_id: admin.id, motivo: 'Devolução', request_id: `DEV:${v.id}`,
    } });
    return { p, pg };
  };
  const pedir = (p: { id: string }, valor: number, extra = {}) => r.criar(gestor1, 'quero_reembolsos', { pedido_id: p.id, valor, motivo: 'Devolução de mercadoria', ...extra });
  const autorizar = (id: string) => r.executarAcao(admin, 'quero_reembolsos', id, 'autorizar');
  return { ...t, r, pedido, comDevido, pedir, autorizar };
}

test('trava: o reembolso nasce SOLICITADO com número, cliente e solicitante do servidor; motivo ≥ 5 e Kz inteiro ≥ 1', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const g = t.pedir(p, 1000, { status: 'CONFIRMADO', cliente_nome: 'falso', numero: 'X', solicitado_por: 'outro' });
    assert.equal(g.status, 'SOLICITADO'); assert.equal(g.numero, 'RB-000001'); assert.equal(g.cliente_nome, 'Salão Bermar'); assert.equal(g.solicitado_por, 'u-g1');
    assert.equal(t.pedir(p, 500).numero, 'RB-000002');
    assert.equal(erroDe(() => t.pedir(p, 100, { motivo: 'abc' })).status, 400);
    assert.ok(erroDe(() => t.pedir(p, 0)).status >= 400);
    assert.ok(erroDe(() => t.pedir(p, 10.5)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: nunca acima do saldo devido (recebido validado − saldo da venda − reembolsos vivos); anulado liberta', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido(3000);
    assert.equal(erroDe(() => t.pedir(p, 3001)).status, 409);
    const a = t.pedir(p, 2000);
    assert.equal(erroDe(() => t.pedir(p, 1001)).status, 409);
    t.r.atualizar(t.gestor1, 'quero_reembolsos', a.id, { motivo_anulacao: 'Pedido repetido' });
    t.r.executarAcao(t.gestor1, 'quero_reembolsos', a.id, 'anular');
    t.pedir(p, 3000);
  } finally { t.fechar(); }
});

test('trava: sem devolução nada é devido, e pedido em rascunho não aceita reembolso (409)', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    const pg = t.r.criar(t.gestor1, 'quero_pagamentos', { pedido_id: p.id, valor: 10000, metodo: 'NUMERARIO' });
    t.r.executarAcao(t.admin, 'quero_pagamentos', pg.id, 'validar');
    assert.equal(erroDe(() => t.pedir(p, 100)).status, 409);
    assert.equal(erroDe(() => t.pedir(t.pedido('RASCUNHO'), 100)).status, 409);
  } finally { t.fechar(); }
});

test('trava: quem solicita não autoriza (nem o administrador) e só o administrador autoriza', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const doGestor = t.pedir(p, 1000);
    assert.equal(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_reembolsos', doGestor.id, 'autorizar')).status, 403);
    const doAdmin = t.r.criar(t.admin, 'quero_reembolsos', { pedido_id: p.id, valor: 500, motivo: 'Devolução parcial', empresa_id: t.emp1.id });
    assert.equal(erroDe(() => t.autorizar(doAdmin.id)).status, 403);
    t.autorizar(doGestor.id);
    const ok = t.store.obter('quero_reembolsos', doGestor.id)!;
    assert.equal(ok.status, 'AUTORIZADO'); assert.equal(ok.autorizado_por, 'u-admin'); assert.ok(ok.autorizado_em);
  } finally { t.fechar(); }
});

test('trava: confirmar exige data da transferência e comprovativo; só se confirma o autorizado', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const a = t.pedir(p, 1000);
    // Ainda solicitado: a ação nem está disponível.
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar')).status, 403);
    t.autorizar(a.id);
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar')).status, 400);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { data_pagamento: '2026-12-08' });
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar')).status, 400);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { comprovativo: 'TRF-123' });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar');
    const c = t.store.obter('quero_reembolsos', a.id)!;
    assert.equal(c.status, 'CONFIRMADO'); assert.equal(c.confirmado_por, 'u-admin'); assert.ok(c.confirmado_em);
  } finally { t.fechar(); }
});

test('trava: mudar valor ou destino depois de autorizar invalida a autorização (volta a SOLICITADO)', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const a = t.pedir(p, 1000, { referencia: 'AO06.0001' });
    t.autorizar(a.id);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { referencia: 'AO06.9999', data_pagamento: '2026-12-08', comprovativo: 'TRF-1' });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar');
    const r = t.store.obter('quero_reembolsos', a.id)!;
    assert.equal(r.status, 'SOLICITADO'); assert.equal(r.autorizado_por, null); assert.match(String(r.aviso), /invalidada/);
    t.autorizar(a.id);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { valor: 1500 });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar');
    assert.equal(t.store.obter('quero_reembolsos', a.id)!.status, 'SOLICITADO');
  } finally { t.fechar(); }
});

test('trava: anular exige motivo ≥ 5; confirmado não se anula; concluído não se altera nem se arquiva', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const a = t.pedir(p, 1000);
    assert.ok(erroDe(() => t.r.executarAcao(t.gestor1, 'quero_reembolsos', a.id, 'anular')).status >= 400);
    t.autorizar(a.id);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { data_pagamento: '2026-12-08', comprovativo: 'TRF-1' });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar');
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { motivo_anulacao: 'Engano de cliente' });
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'anular')).status, 403);
    assert.ok(erroDe(() => t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { valor: 5 })).detalhes?.erros.valor);
    assert.ok(erroDe(() => t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { motivo: 'outro motivo' })).detalhes?.erros.motivo);
    assert.equal(erroDe(() => t.r.arquivar(t.admin, 'quero_reembolsos', a.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: estornar um pagamento é bloqueado se os reembolsos deixam de ter cobertura; anular liberta', () => {
  const t = cenario();
  try {
    const { p, pg } = t.comDevido();
    const a = t.pedir(p, 3000);
    t.r.atualizar(t.admin, 'quero_pagamentos', pg.id, { estornado_motivo: 'Erro de digitação' });
    assert.equal(erroDe(() => t.r.executarAcao(t.admin, 'quero_pagamentos', pg.id, 'estornar')).status, 409);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { motivo_anulacao: 'Reembolso desnecessário' });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'anular');
    t.r.executarAcao(t.admin, 'quero_pagamentos', pg.id, 'estornar');
    assert.equal(t.store.obter('quero_pagamentos', pg.id)!.status, 'ESTORNADO');
  } finally { t.fechar(); }
});

test('auditoria (T54j): solicitar, autorizar e confirmar ficam registados com quem, estado antes/depois', () => {
  const t = cenario();
  try {
    const { p } = t.comDevido();
    const a = t.pedir(p, 1000);
    t.autorizar(a.id);
    t.r.atualizar(t.admin, 'quero_reembolsos', a.id, { data_pagamento: '2026-12-08', comprovativo: 'TRF-9' });
    t.r.executarAcao(t.admin, 'quero_reembolsos', a.id, 'confirmar');
    const lista = t.auditoria.listar(t.admin, { recurso: 'quero_reembolsos', registro_id: a.id, por_pagina: '50' }).itens;
    assert.equal(lista.filter((e) => e.acao === 'criar').length, 1);
    assert.equal(lista.find((e) => e.acao === 'criar')?.usuario_id, 'u-g1');
    // tipo-unknown: valores arbitrários do JSON de auditoria, só comparados
    type Par = [unknown, unknown];
    const mudancas = (campo: string) => lista.filter((e) => e.alteracoes && typeof e.alteracoes === 'object' && campo in e.alteracoes)
      .map((e) => ({ por: e.usuario_id, par: (e.alteracoes as Record<string, Par>)[campo] }));
    const estados = mudancas('status').map((m) => m.par);
    assert.ok(estados.some((par) => par?.[0] === 'SOLICITADO' && par?.[1] === 'AUTORIZADO'), 'autorização registada');
    assert.ok(estados.some((par) => par?.[0] === 'AUTORIZADO' && par?.[1] === 'CONFIRMADO'), 'confirmação registada');
    assert.ok(mudancas('status').every((m) => m.por === 'u-admin'), 'só o administrador mexe no estado');
    assert.ok(mudancas('autorizado_por').some((m) => m.par?.[1] === 'u-admin'), 'quem autorizou registado');
    assert.ok(mudancas('confirmado_por').some((m) => m.par?.[1] === 'u-admin'), 'quem confirmou registado');
  } finally { t.fechar(); }
});
