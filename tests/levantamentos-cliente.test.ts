// T62f — recurso crm_levantamentos_cliente (réplica de LevantamentoCliente): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
let n = 0;
const cliente = (t: Amb) => t.registros.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bela', telefone: '923000111', empresa_id: t.emp1.id });
const lev = (t: Amb, quem: Amb['gestor1'], clienteId: string, extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'crm_levantamentos_cliente', { cliente_id: clienteId, request_id: `lv-${n++}`, empresa_id: t.emp1.id, ...extra });

test('trava: autor, hora, origem dos dados, ambiente e nome do cliente vêm do servidor', () => {
  const t = ambiente();
  try {
    const c = cliente(t);
    const l = lev(t, t.promotor1, String(c.id), { vendedor_user_id: 'u-g1', vendedor_nome: 'Falso', origem_dados: 'VENDA', is_teste: true, cliente_nome: 'Outro', data_hora: '2000-01-01T00:00:00Z' });
    assert.equal(l.vendedor_user_id, 'u-p1'); assert.equal(l.vendedor_nome, 'Promotor 1');
    assert.equal(l.origem_dados, 'DECLARACAO_DO_CLIENTE'); assert.equal(Boolean(l.is_teste), false);
    assert.equal(l.cliente_nome, 'Salão Bela'); assert.ok(String(l.data_hora).startsWith('2026') || String(l.data_hora) > '2001');
  } finally { t.fechar(); }
});

test('trava: cliente existente da empresa, request_id não duplica, origens em JSON', () => {
  const t = ambiente();
  try {
    const c = cliente(t);
    assert.ok(erroDe(() => lev(t, t.gestor1, 'nao-existe')).status >= 400);
    lev(t, t.gestor1, String(c.id), { request_id: 'igual', origens_json: '{"fornecedor":"X"}' });
    assert.ok(erroDe(() => lev(t, t.gestor1, String(c.id), { request_id: 'igual' })).detalhes?.erros.request_id);
    assert.ok(erroDe(() => lev(t, t.gestor1, String(c.id), { origens_json: '{mau' })).detalhes?.erros.origens_json);
    assert.ok(erroDe(() => lev(t, t.gestor1, String(c.id), { origens_json: '3' })).detalhes?.erros.origens_json);
  } finally { t.fechar(); }
});

test('trava: o autor vê o seu levantamento; ninguém arquiva', () => {
  const t = ambiente();
  try {
    const c = cliente(t);
    const l = lev(t, t.promotor1, String(c.id));
    assert.ok(JSON.stringify(t.registros.listar(t.promotor1, 'crm_levantamentos_cliente', {})).includes(String(l.id)));
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_levantamentos_cliente', String(l.id), { observacoes: 'x' })).status >= 400); // ninguém tem a permissão editar
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'crm_levantamentos_cliente', String(l.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só quem vê todos lê os levantamentos de outros vendedores', () => {
  const t = ambiente();
  try {
    const c = cliente(t);
    const l = lev(t, t.promotor1, String(c.id));
    const doGestor = lev(t, t.gestor1, String(c.id));
    const vistoPeloPromotor = JSON.stringify(t.registros.listar(t.promotor1, 'crm_levantamentos_cliente', {}));
    assert.ok(vistoPeloPromotor.includes(String(l.id)) && !vistoPeloPromotor.includes(String(doGestor.id)));
    const vistoPeloGestor = JSON.stringify(t.registros.listar(t.gestor1, 'crm_levantamentos_cliente', {}));
    assert.ok(vistoPeloGestor.includes(String(l.id)) && vistoPeloGestor.includes(String(doGestor.id)));
  } finally { t.fechar(); }
});

test('trava: cliente de outra empresa dá 403 e cliente arquivado dá 409', () => {
  const t = ambiente();
  try {
    const outra = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Alheio', telefone: '923000222', empresa_id: t.emp2.id });
    assert.equal(erroDe(() => lev(t, t.gestor1, String(outra.id))).status, 403);
    const c = cliente(t);
    t.registros.arquivar(t.gestor1, 'crm_clientes', String(c.id));
    assert.equal(erroDe(() => lev(t, t.gestor1, String(c.id))).status, 409);
  } finally { t.fechar(); }
});

test('trava: gravado não se altera mesmo com permissão de editar (409 da regra)', () => {
  const t = ambiente();
  try {
    const c = cliente(t);
    const l = lev(t, t.gestor1, String(c.id));
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, 'crm_levantamentos_cliente', String(l.id), { observacoes: 'x' })).status, 409);
  } finally { t.fechar(); }
});
