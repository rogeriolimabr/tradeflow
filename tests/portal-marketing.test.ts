// T58m — consulta de marketing do portal (crm.portalMarketing): só a conta e o ambiente do cliente, sem valores financeiros.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
// tipo-unknown: colunas de recursos diferentes, sem tipo comum
type Res = { itens: Record<string, unknown>[]; totais: Record<string, number> };

function preparar() {
  const t = ambiente();
  const conta = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'A', empresa_id: t.emp1.id, modulos_visiveis: 'marketing,stock' });
  const outra = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'B', empresa_id: t.emp1.id });
  const semMod = t.registros.criar(t.admin, 'contas_contratantes', { nome: 'C', empresa_id: t.emp1.id, modulos_visiveis: 'stock' });
  const base = { empresa_id: t.emp1.id };
  const camp = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'Verão', orcamento_previsto: 900000, conta_contratante_id: conta.id, ...base });
  const campB = t.registros.criar(t.admin, 'crm_campanhas', { nome: 'Alheia', conta_contratante_id: outra.id, ...base });
  const inf = t.registros.criar(t.admin, 'crm_influencers', { nome: 'Ana', fee_acordado: 5000, email: 'a@x.ao', conta_contratante_id: conta.id, ...base });
  const p1 = t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: camp.id, influencer_id: inf.id, ...base });
  t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: camp.id, ...base });
  t.registros.criar(t.admin, 'crm_publicacoes', { campanha_id: campB.id, ...base });
  t.registros.executarAcao?.(t.admin, 'crm_publicacoes', p1.id, 'aprovar');
  const cliente = (c: { id: string }) => ({ id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id, conta_contratante_id: c.id });
  // tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
  const mkt = (u: object, p: object = {}) => (t as unknown as { crm: { portalMarketing: (u: object, p: object) => Res } }).crm.portalMarketing(u, p);
  return { t, conta, outra, semMod, camp, inf, p1, cliente, mkt };
}

test('o cliente vê só as publicações da sua conta, com o nome da campanha e sem valores', () => {
  const { t, conta, cliente, mkt } = preparar();
  try {
    const r = mkt(cliente(conta));
    assert.equal(r.itens.length, 2); assert.equal(r.totais.total, 2); assert.equal(r.totais.previstos, 2);
    assert.ok(r.itens.every((i) => i.campanha_nome === 'Verão'));
    assert.ok(r.itens.every((i) => !('orcamento_previsto' in i) && !('fee_acordado' in i)));
    const c = mkt(cliente(conta), { sub: 'campanhas' });
    assert.equal(c.itens.length, 1); assert.ok(!('orcamento_previsto' in c.itens[0]!) && !('orcamento_executado' in c.itens[0]!));
    const i = mkt(cliente(conta), { sub: 'influencers' });
    assert.equal(i.itens.length, 1); assert.ok(!('fee_acordado' in i.itens[0]!) && !('email' in i.itens[0]!));
  } finally { t.fechar(); }
});

test('filtros: estado e aprovação; estado e sub inválidos são 400; id de outra conta é 404', () => {
  const { t, conta, outra, cliente, mkt } = preparar();
  try {
    assert.equal(mkt(cliente(conta), { aprovada: 'nao' }).itens.length, mkt(cliente(conta)).itens.length - mkt(cliente(conta), { aprovada: 'sim' }).itens.length);
    assert.equal(mkt(cliente(conta), { status: 'PUBLICADA' }).itens.length, 0);
    assert.equal(erroDe(() => mkt(cliente(conta), { status: 'XPTO' })).status, 400);
    assert.equal(erroDe(() => mkt(cliente(conta), { sub: 'custos' })).status, 400);
    assert.equal(erroDe(() => mkt(cliente(conta), { sub: 'campanhas', aprovada: 'sim' })).status, 400);
    const alheia = t.store.todos('crm_campanhas').find((c) => c.conta_contratante_id === outra.id);
    assert.equal(erroDe(() => mkt(cliente(conta), { sub: 'campanhas', id: String(alheia?.id) })).status, 404);
  } finally { t.fechar(); }
});

test('conta sem o módulo marketing ou inativa é 403; outra conta e preview só pela administração', () => {
  const { t, conta, outra, semMod, cliente, mkt } = preparar();
  try {
    assert.equal(erroDe(() => mkt(cliente(semMod))).status, 403);
    assert.equal(erroDe(() => mkt(cliente(conta), { conta_id: outra.id })).status, 403);
    assert.equal(mkt(t.admin, { preview: true, conta_id: String(outra.id) }).itens.length, 1);
    t.registros.atualizar(t.admin, 'contas_contratantes', conta.id, { status: 'INATIVO' });
    assert.equal(erroDe(() => mkt(cliente(conta))).status, 403);
  } finally { t.fechar(); }
});
