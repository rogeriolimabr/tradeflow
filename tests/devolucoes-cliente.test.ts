// T52f — recurso quero_devolucoes_cliente (réplica de registar_devolucao_cliente): só o conforme repõe stock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Venda = { pedido: { id: string } };

function cenario() {
  const t = ambiente();
  const r = t.registros;
  const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', sku: 'FULA1L', ean: '5601234567894', preco_kz: 1500 });
  const armazem = r.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém Viana', tipo: 'ARMAZEM', principal: true });
  r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: produto.id, local_id: armazem.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
  const cliente = r.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bermar', telefone: '923000111' });
  // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
  const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): Venda } }).quero;
  const { pedido } = quero.vendaDireta(t.gestor1, { request_id: 'req-vd-dev1', cliente_id: cliente.id, itens: [{ produto_id: produto.id, quantidade: 4 }] });
  const recebedor = t.store.todos('usuarios')[0];
  const saldo = () => (t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ?').get(produto.id) as { saldo: number }).saldo;
  const devolver = (extra = {}) => r.criar(t.gestor1, 'quero_devolucoes_cliente', { empresa_id: t.emp1.id, pedido_id: pedido.id, produto_id: produto.id, quantidade: 1, condicao: 'CONFORME', motivo: 'Cliente devolveu', recebedor_user_id: recebedor?.id ?? t.gestor1.id, request_id: 'req-dev-0001', ...extra });
  return { ...t, produto, saldo, devolver, temRecebedor: !!recebedor };
}

test('trava: o conforme repõe stock (DEVOLUCAO), acima do entregue 409, reenvio 409, não se altera nem arquiva', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    assert.equal(t.saldo(), 6);
    const d = t.devolver();
    assert.equal(t.saldo(), 7); assert.equal(d.efeito_financeiro, true);
    assert.equal(erroDe(() => t.devolver()).status, 409);
    assert.equal(erroDe(() => t.devolver({ request_id: 'req-dev-0002', quantidade: 4 })).status, 409);
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, 'quero_devolucoes_cliente', d.id, { motivo: 'outro motivo' })).status, 409);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'quero_devolucoes_cliente', d.id)).status, 422);
    assert.equal(t.saldo(), 7);
  } finally { t.fechar(); }
});

test('trava: danificada recusada (422), motivo curto 400, promotor 403', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    assert.equal(erroDe(() => t.devolver({ condicao: 'DANIFICADA' })).status, 422);
    assert.equal(erroDe(() => t.devolver({ motivo: 'x' })).status, 400);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'quero_devolucoes_cliente', { empresa_id: t.emp1.id })).status, 403);
    assert.equal(t.saldo(), 6);
  } finally { t.fechar(); }
});

test('abate à venda: devolução recebida cria evento DEVOLUCAO_RECEBIDA ao preço da linha e reduz o valor líquido', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    const venda = () => t.store.todos('quero_vendas')[0] ?? { valor_liquido: -1 };
    assert.equal(Number(venda().valor_liquido), 6000);
    const d = t.devolver();
    assert.equal(Number(d.valor_abatido), 1500);
    const eventos = t.store.todos('quero_eventos_venda').filter((e) => e.tipo === 'DEVOLUCAO_RECEBIDA');
    assert.equal(eventos.length, 1); assert.equal(Number(eventos[0]?.valor), -1500);
    assert.equal(Number(venda().valor_liquido), 4500);
    t.devolver({ request_id: 'req-dev-0002', quantidade: 3 });
    assert.equal(Number(venda().valor_liquido), 0);
  } finally { t.fechar(); }
});

test('várias linhas: serviço quero.devolucaoCliente é tudo-ou-nada e o reenvio não repete', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
    const quero = (t as unknown as { quero: { devolucaoCliente(u: unknown, d: unknown): { devolucoes: unknown[]; _repetido: boolean } } }).quero;
    const recebedor = t.store.todos('usuarios')[0]?.id ?? 'u-g1';
    const base = { request_id: 'req-multi-01', pedido_id: t.store.todos('quero_pedidos')[0]?.id, motivo: 'Cliente devolveu', recebedor_user_id: recebedor };
    // uma linha acima do entregue (4) falha a transação toda: nada fica e o stock não muda
    assert.equal(erroDe(() => quero.devolucaoCliente(t.gestor1, { ...base, itens: [{ produto_id: t.produto.id, quantidade: 5 }] })).status, 409);
    assert.equal(t.store.todos('quero_devolucoes_cliente').length, 0);
    assert.equal(t.saldo(), 6);
    const r = quero.devolucaoCliente(t.gestor1, { ...base, itens: [{ produto_id: t.produto.id, quantidade: 2 }] });
    assert.equal(r.devolucoes.length, 1); assert.equal(t.saldo(), 8);
    const repetido = quero.devolucaoCliente(t.gestor1, { ...base, itens: [{ produto_id: t.produto.id, quantidade: 2 }] });
    assert.equal(repetido._repetido, true); assert.equal(t.saldo(), 8);
    assert.equal(erroDe(() => quero.devolucaoCliente(t.gestor1, { ...base, request_id: 'req-multi-02', itens: [{ produto_id: t.produto.id, quantidade: 1 }, { produto_id: t.produto.id, quantidade: 1 }] })).status, 422);
    assert.equal(erroDe(() => quero.devolucaoCliente(t.promotor1, { ...base, request_id: 'req-multi-03', itens: [{ produto_id: t.produto.id, quantidade: 1 }] })).status, 403);
  } finally { t.fechar(); }
});

test('várias linhas: 2 produtos ficam registados; se só a segunda excede o entregue, nenhuma fica', () => {
  const t = cenario();
  try {
    if (!t.temRecebedor) t.store.db.prepare("INSERT INTO usuarios (id, empresa_id, nome, email, papel, ativo, criado_em, atualizado_em) VALUES ('u-g1', ?, 'Gestor 1', 'g1@teste.ao', 'gestor', 1, '2026-01-01', '2026-01-01')").run(t.emp1.id);
    const r = t.registros;
    const p2 = r.criar(t.gestor1, 'produtos', { nome: 'Sabão Lux', sku: 'LUX1', ean: '5601234567801', preco_kz: 500 });
    const armazem = t.store.todos('kubuka_locais_stock')[0];
    r.criar(t.gestor1, 'kubuka_movimentos_stock', { produto_id: p2.id, local_id: armazem?.id, tipo: 'SALDO_ABERTURA', quantidade: 10 });
    const cliente = t.store.todos('crm_clientes')[0];
    // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
    const quero = (t as unknown as { quero: { vendaDireta(u: unknown, d: unknown): Venda; devolucaoCliente(u: unknown, d: unknown): { devolucoes: unknown[] } } }).quero;
    const { pedido } = quero.vendaDireta(t.gestor1, { request_id: 'req-vd-dev2', cliente_id: cliente?.id, itens: [{ produto_id: t.produto.id, quantidade: 2 }, { produto_id: p2.id, quantidade: 3 }] });
    const stock2 = () => (t.store.db.prepare('SELECT saldo FROM kubuka_saldos WHERE produto_id = ?').get(p2.id) as { saldo: number }).saldo;
    const antes = [t.saldo(), stock2()];
    const base = { pedido_id: pedido.id, motivo: 'Cliente devolveu', recebedor_user_id: t.store.todos('usuarios')[0]?.id ?? 'u-g1' };
    const registos = () => t.store.todos('quero_devolucoes_cliente').filter((d) => d.pedido_id === pedido.id).length;
    // a primeira linha é válida, a segunda excede o entregue (3): 409 e nada fica
    assert.equal(erroDe(() => quero.devolucaoCliente(t.gestor1, { ...base, request_id: 'req-multi-11', itens: [{ produto_id: t.produto.id, quantidade: 1 }, { produto_id: p2.id, quantidade: 4 }] })).status, 409);
    assert.equal(registos(), 0); assert.deepEqual([t.saldo(), stock2()], antes);
    const ok = quero.devolucaoCliente(t.gestor1, { ...base, request_id: 'req-multi-12', itens: [{ produto_id: t.produto.id, quantidade: 1 }, { produto_id: p2.id, quantidade: 2 }] });
    assert.equal(ok.devolucoes.length, 2); assert.equal(registos(), 2);
    assert.deepEqual([t.saldo(), stock2()], [antes[0]! + 1, antes[1]! + 2]);
  } finally { t.fechar(); }
});

test('recebedores: o supervisor vê só ativos da empresa com perfil de receção (id e nome), sem ler usuarios', () => {
  const t = ambiente();
  try {
    const novo = (nome: string, empresa: string, papel: string) => t.registros.criar(t.admin, 'usuarios', { nome, email: `${nome}@x.ao`, papel, empresa_id: empresa }) as { id: string };
    const arm = novo('rarm', t.emp1.id, 'gestor'); const inativo = novo('rinativo', t.emp1.id, 'gestor'); const prom = novo('rprom', t.emp1.id, 'promotor'); const outra = novo('routra', t.emp2.id, 'gestor');
    t.registros.atualizar(t.admin, 'usuarios', inativo.id, { ativo: false });
    const supervisor = { id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
    const quero = (t as unknown as { quero: { recebedoresDevolucao(u: unknown): { id: string; titulo: string }[] } }).quero;
    const lista = quero.recebedoresDevolucao(supervisor);
    assert.ok(lista.some((x) => x.id === arm.id));
    for (const u of [inativo, prom, outra]) assert.ok(!lista.some((x) => x.id === u.id), u.id);
    assert.deepEqual(Object.keys(lista[0]!).sort(), ['id', 'titulo']);
    assert.equal(erroDe(() => t.registros.opcoes(supervisor, 'usuarios')).status, 403);
    assert.equal(erroDe(() => quero.recebedoresDevolucao(t.promotor1)).status, 403);
  } finally { t.fechar(); }
});

test('empresas: recebedor de outra empresa recusado (403) e reenvio não devolve o registo de outra empresa', () => {
  const t = cenario();
  try {
    const outro = t.registros.criar(t.admin, 'usuarios', { nome: 'rcvoutra', email: 'rcvoutra@x.ao', papel: 'gestor', empresa_id: t.emp2.id }) as { id: string };
    const proprio = t.registros.criar(t.admin, 'usuarios', { nome: 'rcvproprio', email: 'rcvproprio@x.ao', papel: 'gestor', empresa_id: t.emp1.id }) as { id: string };
    assert.equal(erroDe(() => t.devolver({ recebedor_user_id: outro.id })).status, 403);
    assert.equal(t.saldo(), 6);
    const d = t.devolver({ recebedor_user_id: proprio.id, request_id: 'req-dev-emp1:1' });
    assert.equal(t.saldo(), 7);
    // tipo-unknown: os serviços montados em JS não têm tipo declarado para `quero`
    const quero = (t as unknown as { quero: { devolucaoCliente(u: unknown, c: unknown): { devolucoes: { id: string }[]; _repetido: boolean } } }).quero;
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    const r = (() => { try { return quero.devolucaoCliente(gestor2, { request_id: 'req-dev-emp1', pedido_id: 'x', recebedor_user_id: outro.id, motivo: 'tentativa', itens: [{ produto_id: t.produto.id, quantidade: 1 }] }); } catch (e) { return { erro: e }; } })();
    assert.ok(!('devolucoes' in r) || !r.devolucoes.some((x) => x.id === d.id), 'não pode devolver o registo da outra empresa');
  } finally { t.fechar(); }
});
