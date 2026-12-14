// T26b — recurso crm_inteligencia_concorrente (réplica de InteligenciaConcorrente): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
const obs = (t: Amb, quem: Amb['gestor1'], extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'crm_inteligencia_concorrente', { foto_url: 'mp/f.jpg', produto_concorrente: 'Patê', empresa_id: t.emp1.id, ...extra });

test('trava: autor, estado e validade de 30 dias vêm do servidor', () => {
  const t = ambiente();
  try {
    const o = obs(t, t.promotor1, { usuario_id: 'u-g1', usuario_nome: 'Falso', status: 'ARQUIVADO', data_expira: '2000-01-01T00:00:00Z' });
    assert.equal(o.usuario_id, 'u-p1'); assert.equal(o.status, 'ATIVO');
    const dias = (new Date(String(o.data_expira)).getTime() - Date.now()) / 86_400_000;
    assert.ok(dias > 29 && dias <= 30);
  } finally { t.fechar(); }
});

test('trava: foto e produto obrigatórios, preços em Kz inteiros, fontes em lista JSON', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => obs(t, t.gestor1, { foto_url: '' })).detalhes?.erros.foto_url);
    assert.ok(erroDe(() => obs(t, t.gestor1, { produto_concorrente: ' ' })).detalhes?.erros.produto_concorrente);
    assert.ok(erroDe(() => obs(t, t.gestor1, { preco_observado: 10.5 })).status >= 400);
    assert.ok(erroDe(() => obs(t, t.gestor1, { preco_observado: -1 })).status >= 400);
    assert.ok(erroDe(() => obs(t, t.gestor1, { fontes_web: '{"a":1}' })).detalhes?.erros.fontes_web);
    assert.equal(obs(t, t.gestor1, { preco_observado: 1579, fontes_web: '[]' }).preco_observado, 1579);
  } finally { t.fechar(); }
});

test('trava: o produto do catálogo tem de existir e ser da empresa', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => obs(t, t.gestor1, { produto_concorrente_id: 'nao-existe' })).status >= 400);
    const p = t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: 'Patê', empresa_id: t.emp1.id });
    assert.equal(obs(t, t.gestor1, { produto_concorrente_id: String(p.id) }).produto_concorrente_id, p.id);
  } finally { t.fechar(); }
});

test('trava: só quem vê tudo vê as de outros; gravada não se altera, só se arquiva (uma vez)', () => {
  const t = ambiente();
  try {
    const o = obs(t, t.promotor1);
    const g = obs(t, t.gestor1);
    const vistas = (q: Amb['gestor1']) => JSON.stringify(t.registros.listar(q, 'crm_inteligencia_concorrente', {}));
    assert.ok(vistas(t.promotor1).includes(String(o.id))); assert.ok(!vistas(t.promotor1).includes(String(g.id)));
    assert.ok(vistas(t.gestor1).includes(String(o.id)));
    assert.equal(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_inteligencia_concorrente', String(o.id), { impacto: 'ALTO' })).status, 409);
    t.registros.executarAcao(t.gestor1, 'crm_inteligencia_concorrente', String(o.id), 'arquivar');
    assert.equal(t.store.obter('crm_inteligencia_concorrente', String(o.id))?.status, 'ARQUIVADO');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'crm_inteligencia_concorrente', String(o.id), 'arquivar')).status >= 400);
  } finally { t.fechar(); }
});

test('regra: diferença de preço face ao nosso produto comparável, impacto e ação sugerida', () => {
  const t = ambiente();
  try {
    const nosso = t.registros.criar(t.gestor1, 'produtos', { nome: 'Patê Fula', preco_kz: 1000, empresa_id: t.emp1.id });
    const o = obs(t, t.gestor1, { produto_comparavel_id: String(nosso.id), preco_observado: 700, promocao: 'CONFIRMADA', diferenca_preco_pct: 99, produto_comparavel: 'Falso' });
    assert.equal(o.diferenca_preco_pct, 30); assert.equal(o.produto_comparavel, 'Patê Fula');
    assert.equal(o.impacto, 'CRITICO');
    assert.match(String(o.acao_sugerida), /Revisar competitividade/);
    // sem produto comparável: sem diferença, impacto pelo resto
    const s = obs(t, t.gestor1, { preco_observado: 700, ponto_extra: true });
    assert.equal(s.diferenca_preco_pct ?? null, null); assert.equal(s.impacto, 'MEDIO');
    // impacto dado pelo utilizador é respeitado
    assert.equal(obs(t, t.gestor1, { impacto: 'ALTO' }).impacto, 'ALTO');
  } finally { t.fechar(); }
});

test('trava: o produto comparável tem de existir e ser da empresa', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => obs(t, t.gestor1, { produto_comparavel_id: 'nao-existe' })).status >= 400);
  } finally { t.fechar(); }
});
