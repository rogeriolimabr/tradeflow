// Plano de incentivo (réplica de PlanoIncentivo/PremioIncentivo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { pontosVenda } from '../src/modulos/organizacao/recursos/incentivo.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id };
  const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
  return { ...t, r: t.registros, promotor2, cliente };
}
const plano = (t: ReturnType<typeof cenario>, extra = {}) => t.r.criar(t.gestor1, 'planos_incentivo', { mes: '2026-11', cliente_id: t.emp1.id, titulo: 'Novembro', ...extra });

test('trava: mês AAAA-MM válido e título obrigatório; cliente vem do cadastro', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'planos_incentivo', { mes: '2026-13', cliente_id: t.emp1.id, titulo: 'x' })).detalhes.erros.mes);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'planos_incentivo', { mes: '2026-11', cliente_id: t.emp1.id })).detalhes.erros.titulo);
    const p = plano(t, { cliente_nome: 'falso' });
    assert.equal(p.cliente_nome, 'Empresa Um'); assert.equal(p.status, 'ABERTO'); assert.equal(p.peso_venda_kz, 1000); assert.equal(p.total_kz, 0);
  } finally { t.fechar(); }
});

test('trava: um plano por cliente e mês; mês e cliente não mudam', () => {
  const t = cenario();
  try {
    const p = plano(t);
    assert.ok(erroDe(() => plano(t)).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'planos_incentivo', p.id, { mes: '2026-12' })).detalhes.erros.mes);
  } finally { t.fechar(); }
});

test('trava: pontos inteiros >= 0, Kz por ponto >= 1, dias previstos 1 a 31', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => plano(t, { pts_visita: -1 })).detalhes.erros.pts_visita);
    assert.ok(erroDe(() => plano(t, { peso_venda_kz: 0 })).detalhes.erros.peso_venda_kz);
    assert.ok(erroDe(() => plano(t, { dias_previstos: 32 })).detalhes.erros.dias_previstos);
    assert.ok(erroDe(() => plano(t, { pts_foto: 1.5 })).detalhes.erros.pts_foto);
    assert.equal(pontosVenda(25500, 1000), 25); assert.equal(pontosVenda(500, 0), 0);
  } finally { t.fechar(); }
});

test('trava: só a gestão cria e altera planos e prémios (promotor e cliente só leem)', () => {
  const t = cenario();
  try {
    const p = plano(t);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'planos_incentivo', { mes: '2026-12', cliente_id: t.emp1.id, titulo: 'x' })).status, 403);
    assert.equal(erroDe(() => t.r.atualizar(t.cliente, 'planos_incentivo', p.id, { titulo: 'y' })).status, 403);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 5 })).status, 403);
    assert.equal(t.r.listar(t.promotor1, 'planos_incentivo', {}).itens.length, 1);
  } finally { t.fechar(); }
});

test('trava: gestor só lança planos da própria empresa', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'planos_incentivo', { mes: '2026-11', cliente_id: t.emp2.id, titulo: 'x' })).detalhes.erros.cliente_id);
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    plano(t);
    assert.equal(t.r.listar(gestor2, 'planos_incentivo', {}).itens.length, 0);
  } finally { t.fechar(); }
});

test('trava: prémio herda cliente e mês do plano, Kz inteiros e plano inexistente recusado', () => {
  const t = cenario();
  try {
    const p = plano(t);
    const pr = t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, posicao: 1, valor_kz: 50000, mes: '2000-01', cliente_id: 'x', promotor_user_id: 'u-p1', promotor_nome: 'Promotor 1' });
    assert.equal(pr.mes, '2026-11'); assert.equal(pr.cliente_id, t.emp1.id); assert.equal(pr.cliente_nome, 'Empresa Um');
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 10.5 })).detalhes.erros.valor_kz);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: -1 })).detalhes.erros.valor_kz);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: 'nao-existe', valor_kz: 1 })).detalhes.erros.plano_id);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'premios_incentivo', pr.id, { plano_id: 'outro' })).detalhes.erros.plano_id);
  } finally { t.fechar(); }
});

test('trava: prémio coletivo não tem posição nem promotor; atribuir exige promotor', () => {
  const t = cenario();
  try {
    const p = plano(t);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, is_coletivo: true, posicao: 1 })).detalhes.erros.is_coletivo);
    const c = t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, is_coletivo: true, detalhe: 'Lanche da equipa' });
    assert.equal(c.posicao, null);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, atribuido: true })).detalhes.erros.atribuido);
  } finally { t.fechar(); }
});

test('trava: o promotor só vê os seus prémios; gestão e cliente veem todos', () => {
  const t = cenario();
  try {
    const p = plano(t);
    t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, posicao: 1, promotor_user_id: 'u-p1', valor_kz: 1 });
    t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, posicao: 2, promotor_user_id: 'u-p2', valor_kz: 1 });
    t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, is_coletivo: true, valor_kz: 1 });
    assert.equal(t.r.listar(t.promotor1, 'premios_incentivo', {}).itens.length, 1);
    assert.equal(t.r.listar(t.gestor1, 'premios_incentivo', {}).itens.length, 3);
    assert.equal(t.r.listar(t.cliente, 'premios_incentivo', {}).itens.length, 3);
  } finally { t.fechar(); }
});

test('trava: total de prémios só do servidor, refeito a cada prémio', () => {
  const t = cenario();
  try {
    const p = plano(t, { total_kz: 999 });
    assert.equal(p.total_kz, 0);
    const a = t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 30000 });
    t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 20000 });
    assert.equal(t.r.obter(t.gestor1, 'planos_incentivo', p.id).total_kz, 50000);
    t.r.atualizar(t.gestor1, 'premios_incentivo', a.id, { valor_kz: 10000 });
    assert.equal(t.r.obter(t.gestor1, 'planos_incentivo', p.id).total_kz, 30000);
    assert.equal(t.r.atualizar(t.gestor1, 'planos_incentivo', p.id, { total_kz: 1 }).total_kz, 30000);
  } finally { t.fechar(); }
});

test('trava: fechar carimba quem e quando; plano fechado congela tudo e não reabre', () => {
  const t = cenario();
  try {
    const p = plano(t);
    const pr = t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 40000 });
    const f = t.r.atualizar(t.gestor1, 'planos_incentivo', p.id, { status: 'FECHADO', fechado_por: 'falso' });
    assert.equal(f.status, 'FECHADO'); assert.equal(f.fechado_por, 'Gestor 1'); assert.equal(f.fechado_por_id, 'u-g1'); assert.ok(f.fechado_em); assert.equal(f.total_kz, 40000);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'planos_incentivo', p.id, { status: 'ABERTO' })).detalhes.erros.status);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'planos_incentivo', p.id, { pts_visita: 99 })).detalhes.erros.pts_visita);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'premios_incentivo', { plano_id: p.id, valor_kz: 1 })).detalhes.erros.plano_id);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'premios_incentivo', pr.id, { valor_kz: 1 })).detalhes.erros.plano_id);
  } finally { t.fechar(); }
});
