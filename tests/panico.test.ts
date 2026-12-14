// T33h — recurso pedidos_panico (réplica de PanicRequest / BotaoPanico.jsx): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
const pedido = (t: Amb, quem: Amb['gestor1'], extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'pedidos_panico', { loja_nome: 'Loja Talatona', produto: 'Nocal 330ml', foto_url: 'https://x/f.jpg', empresa_id: t.emp1.id, ...extra });

test('trava: loja, produto e foto são obrigatórios', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => pedido(t, t.promotor1, { loja_nome: ' ' })).detalhes?.erros.loja_nome);
    assert.ok(erroDe(() => pedido(t, t.promotor1, { produto: '' })).detalhes?.erros.produto);
    assert.ok(erroDe(() => pedido(t, t.promotor1, { foto_url: '' })).detalhes?.erros.foto_url);
  } finally { t.fechar(); }
});

test('trava: estado, preço, bónus, "antes" e solicitante vêm do servidor', () => {
  const t = ambiente();
  try {
    const p = pedido(t, t.promotor1, { estado: 'resolvido', preco_kz: 1, bonus_promotor_kz: 99999, antes_pct: 5, depois_pct: 100, solicitante_id: 'x', solicitante_nome: 'Falso' });
    assert.equal(p.estado, 'novo'); assert.equal(p.preco_kz, 15000); assert.equal(p.bonus_promotor_kz, 5000); assert.equal(p.antes_pct, 40);
    assert.equal(p.depois_pct, null); assert.equal(p.solicitante_id, 'u-p1'); assert.equal(p.solicitante_nome, 'Promotor 1');
  } finally { t.fechar(); }
});

test('trava: carteira do cliente bloqueada (sem saldo) recusa o pedido; ativa aceita', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    assert.equal(c.estado, 'bloqueado');
    assert.equal(erroDe(() => pedido(t, t.promotor1)).status, 409);
    const m = t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: String(c.id), valor_kz: 500000 });
    t.registros.executarAcao(t.admin, 'transacoes_carteira', String(m.id), 'aprovar');
    assert.equal(pedido(t, t.promotor1).estado, 'novo');
  } finally { t.fechar(); }
});

test('trava: só a gestão trata o pedido; preço e solicitante não mudam', () => {
  const t = ambiente();
  try {
    const p = pedido(t, t.promotor1);
    assert.ok([403].includes(erroDe(() => t.registros.atualizar(t.promotor1, 'pedidos_panico', String(p.id), { estado: 'cancelado' })).status));
    const r = t.registros.atualizar(t.gestor1, 'pedidos_panico', String(p.id), { estado: 'atribuido', depois_pct: 98, resultado_kz: 120000, promotor_nome: 'Ana', preco_kz: 1, antes_pct: 1, solicitante_id: 'x' });
    assert.equal(r.estado, 'atribuido'); assert.equal(r.depois_pct, 98); assert.equal(r.resultado_kz, 120000);
    assert.equal(r.preco_kz, 15000); assert.equal(r.antes_pct, 40); assert.equal(r.solicitante_id, 'u-p1');
  } finally { t.fechar(); }
});

test('trava: estado só avança; promotor e % depois para resolver; resolvido não se altera', () => {
  const t = ambiente();
  try {
    const id = String(pedido(t, t.promotor1).id);
    const mudar = (v: Parameters<Amb['registros']['atualizar']>[3]) => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, v);
    assert.equal(erroDe(() => mudar({ estado: 'resolvido' })).status, 409);
    assert.ok(erroDe(() => mudar({ estado: 'atribuido' })).detalhes?.erros.promotor_nome);
    assert.equal(mudar({ estado: 'atribuido', promotor_nome: 'Ana' }).estado, 'atribuido');
    mudar({ estado: 'em_curso' });
    assert.ok(erroDe(() => mudar({ estado: 'resolvido' })).detalhes?.erros.depois_pct);
    assert.equal(mudar({ estado: 'resolvido', depois_pct: 98, foto_depois_url: 'https://x/d.jpg' }).estado, 'resolvido');
    assert.equal(erroDe(() => mudar({ resultado_kz: 5 })).status, 409);
    assert.equal(erroDe(() => mudar({ estado: 'novo' })).status, 409);
    const c = String(pedido(t, t.promotor1).id);
    assert.equal(t.registros.atualizar(t.gestor1, 'pedidos_panico', c, { estado: 'cancelado' }).estado, 'cancelado');
  } finally { t.fechar(); }
});

test('trava: um pedido de pânico não se arquiva', () => {
  const t = ambiente();
  try {
    const p = pedido(t, t.promotor1);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'pedidos_panico', String(p.id))).status, 422);
  } finally { t.fechar(); }
});

test('trava: foto depois obrigatória, promotor da mesma empresa, loja/produto/foto fixos, resolvido_em do servidor', () => {
  const t = ambiente();
  try {
    const p = pedido(t, t.promotor1); const id = String(p.id);
    const mudar = (v: Record<string, string | number | null>) => t.registros.atualizar(t.gestor1, 'pedidos_panico', id, v);
    const de_fora = t.registros.criar(t.admin, 'colaboradores', { nome: 'De fora', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => mudar({ estado: 'atribuido', promotor_id: de_fora.id })).detalhes?.erros.promotor_id);
    const col = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Promotor Zé', empresa_id: t.emp1.id });
    const a = mudar({ estado: 'atribuido', promotor_id: col.id, promotor_nome: 'Falso', produto: 'Outro', loja_nome: 'Outra' });
    assert.equal(a.promotor_nome, 'Promotor Zé'); assert.equal(a.produto, 'Nocal 330ml'); assert.equal(a.loja_nome, 'Loja Talatona');
    mudar({ estado: 'em_curso' });
    assert.ok(erroDe(() => mudar({ estado: 'resolvido', depois_pct: 90 })).detalhes?.erros.foto_depois_url);
    const r = mudar({ estado: 'resolvido', depois_pct: 90, foto_depois_url: 'https://x/d.jpg', resolvido_em: '2000-01-01T00:00:00Z' });
    assert.notEqual(r.resolvido_em, '2000-01-01T00:00:00Z'); assert.ok(r.resolvido_em);
  } finally { t.fechar(); }
});
