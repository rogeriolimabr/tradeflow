// Ações de campo (réplica de Acao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { calcularRoi } from '../src/modulos/campo/acoes.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: ROI = (receita − custo) / custo × 100; sem custo é 0', () => {
  assert.equal(calcularRoi(150, 100), 50);
  assert.equal(calcularRoi(50, 100), -50);
  assert.equal(calcularRoi(100, 0), 0);
});

test('trava: ROI vem do servidor, nunca do pedido', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', receita_gerada: 2500, roi: 999 });
    t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_realizado: 1000 });
    assert.equal(t.registros.obter(t.gestor1, 'acoes_campo', a.id).roi, 150);
    assert.equal(t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { receita_gerada: 500 }).roi, -50);
  } finally { t.fechar(); }
});

test('trava: nome obrigatório, fim não anterior ao início, Kz inteiros, percentagens 0–100', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { tipo: 'trade' })).detalhes.erros.nome);
    assert.match(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes.erros.data_fim ?? '', /anterior/);
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'B' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_planejado: 10.5 })).detalhes.erros.valor_planejado);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A', meta_cobertura: 101 })).detalhes.erros.meta_cobertura);
  } finally { t.fechar(); }
});

test('trava: promotor e cliente só leem; a supervisão grava', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'acoes_campo', { nome: 'X' })).status, 403);
    assert.equal(t.registros.listar(t.promotor1, 'acoes_campo').itens.length, 1);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'acoes_campo', a.id, { nome: 'Y' })).status, 403);
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(t.registros.listar(cliente, 'acoes_campo').itens.length, 1);
    assert.equal(erroDe(() => t.registros.criar(cliente, 'acoes_campo', { nome: 'X' })).status, 403);
    assert.equal(erroDe(() => t.registros.atualizar(cliente, 'acoes_campo', a.id, { nome: 'Y' })).status, 403);
    const supervisor = { id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    const b = t.registros.criar(supervisor, 'acoes_campo', { nome: 'Sazonal' });
    assert.equal(t.registros.atualizar(supervisor, 'acoes_campo', b.id, { nome: 'Sazonal 2' }).nome, 'Sazonal 2');
  } finally { t.fechar(); }
});

test('trava: orçamento e custo real vêm só das despesas; o pedido não os escolhe', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal', orcamento_total: 999, custo_real_total: 999 });
    assert.equal(a.orcamento_total, 0);
    assert.equal(a.custo_real_total, 0);
    const d1 = t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, categoria: 'brindes', valor_planejado: 5000, valor_realizado: 4000 });
    t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_planejado: 3000, valor_realizado: 1000 });
    let r = t.registros.obter(t.gestor1, 'acoes_campo', a.id);
    assert.equal(r.orcamento_total, 8000);
    assert.equal(r.custo_real_total, 5000);
    // gravar a ação com totais à mão não os muda
    assert.equal(t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { orcamento_total: 1 }).orcamento_total, 8000);
    // corrigir ou arquivar uma despesa refaz as contas
    t.registros.atualizar(t.gestor1, 'despesas_acao', d1.id, { valor_realizado: 2000 });
    assert.equal(t.registros.obter(t.gestor1, 'acoes_campo', a.id).custo_real_total, 3000);
    t.registros.arquivar(t.gestor1, 'despesas_acao', d1.id);
    r = t.registros.obter(t.gestor1, 'acoes_campo', a.id);
    assert.equal(r.orcamento_total, 3000);
    assert.equal(r.custo_real_total, 1000);
  } finally { t.fechar(); }
});

test('trava: despesa — ação existente e fixa, categoria «outros» e data de hoje por omissão, promotor e cliente só leem', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const b = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Páscoa' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: 'nao-existe' })).detalhes.erros.acao_id);
    const d = t.registros.criar(t.gestor1, 'despesas_acao', { acao_id: a.id, valor_realizado: 10 });
    assert.equal(d.categoria, 'outros');
    assert.match(String(d.data), /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'despesas_acao', d.id, { acao_id: b.id })).detalhes.erros.acao_id);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'despesas_acao', { acao_id: a.id })).status, 403);
    assert.equal(t.registros.listar(t.promotor1, 'despesas_acao').itens.length, 1);
  } finally { t.fechar(); }
});

test('trava: lojas da ação só ativas e da empresa; a venda deriva a ação pela loja e data (sem ação = vazio)', () => {
  const t = ambiente();
  try {
    const r = t.registros;
    const loja = r.criar(t.gestor1, 'lojas', { nome: 'Kero Talatona' });
    const outra = r.criar(t.gestor1, 'lojas', { nome: 'Shoprite Belas' });
    const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
    assert.ok(erroDe(() => r.criar(t.gestor1, 'acoes_campo', { nome: 'X', lojas_ids: '["inexistente"]' })).detalhes.erros.lojas_ids);
    const a = r.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', status: 'ativa', data_inicio: '2026-12-01', data_fim: '2026-12-31', lojas_ids: JSON.stringify([loja.id, loja.id]) });
    assert.deepEqual(JSON.parse(String(a.lojas_ids)), [loja.id]);
    const venda = (lojaId: string, data: string, extra = {}) =>
      r.criar(t.gestor1, 'vendas', { loja_id: lojaId, produto_id: produto.id, quantidade: 1, preco_unitario_kz: 100, data, ...extra });
    assert.equal(venda(loja.id, '2026-12-08', { acao_id: 'falsa' }).acao_id, a.id);
    assert.equal(venda(outra.id, '2026-12-08').acao_id ?? null, null);
    assert.equal(venda(loja.id, '2027-01-02').acao_id ?? null, null);
    r.atualizar(t.gestor1, 'acoes_campo', a.id, { status: 'concluida' });
    assert.equal(venda(loja.id, '2026-12-09').acao_id ?? null, null);
  } finally { t.fechar(); }
});

test('trava: loja inativa ou de outra empresa é recusada na ação; entre duas ações ativas ganha a mais recente', () => {
  const t = ambiente();
  try {
    const r = t.registros;
    const inativa = r.criar(t.gestor1, 'lojas', { nome: 'Loja Fechada', status: 'INATIVA' });
    const loja = r.criar(t.gestor1, 'lojas', { nome: 'Kero Talatona' });
    const alheia = r.criar(t.admin, 'lojas', { nome: 'Loja Alheia', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => r.criar(t.gestor1, 'acoes_campo', { nome: 'A', lojas_ids: JSON.stringify([inativa.id]) })).detalhes.erros.lojas_ids);
    assert.ok(erroDe(() => r.criar(t.gestor1, 'acoes_campo', { nome: 'B', lojas_ids: JSON.stringify([alheia.id]) })).detalhes.erros.lojas_ids);
    const produto = r.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
    const campos = { status: 'ativa', data_inicio: '2026-12-01', data_fim: '2026-12-31', lojas_ids: JSON.stringify([loja.id]) };
    r.criar(t.gestor1, 'acoes_campo', { nome: 'Antiga', ...campos });
    const espera = Date.now() + 5; while (Date.now() < espera) { /* garante carimbos distintos */ }
    const nova = r.criar(t.gestor1, 'acoes_campo', { nome: 'Nova', ...campos });
    const v = r.criar(t.gestor1, 'vendas', { loja_id: loja.id, produto_id: produto.id, quantidade: 1, preco_unitario_kz: 100, data: '2026-12-08' });
    assert.equal(v.acao_id, nova.id);
  } finally { t.fechar(); }
});

test('trava: custo previsto do membro = custo/dia × dias (mín. 1), só do servidor; fim não antes do início', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const c = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const m = t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: a.id, colaborador_id: c.id, custo_dia: 5000, data_inicio: '2026-12-01', data_fim: '2026-12-04', custo_total_previsto: 1 });
    assert.equal(m.funcao, 'PROMOTOR');
    assert.equal(m.custo_total_previsto, 15000);
    assert.equal(t.registros.atualizar(t.gestor1, 'equipa_acao', m.id, { data_fim: '2026-12-01' }).custo_total_previsto, 5000);
    assert.equal(t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: a.id, colaborador_id: c.id, custo_dia: 700 }).custo_total_previsto, 700);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: a.id, colaborador_id: c.id, data_inicio: '2026-12-05', data_fim: '2026-12-01' })).detalhes.erros.data_fim);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: a.id, colaborador_id: c.id, custo_dia: 1.5 })).detalhes.erros.custo_dia);
  } finally { t.fechar(); }
});

test('trava: membro da equipa — ação inexistente recusada e ação fixa depois de criado', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const b = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Páscoa' });
    const c = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: 'nao-existe', colaborador_id: c.id })).detalhes.erros.acao_id);
    const m = t.registros.criar(t.gestor1, 'equipa_acao', { acao_id: a.id, colaborador_id: c.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'equipa_acao', m.id, { acao_id: b.id })).detalhes.erros.acao_id);
  } finally { t.fechar(); }
});

test('trava: material da ação — custo total (qtd × unitário) só do servidor, estado fixo, Kz e GPS válidos', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const m = t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: 'Expositor', qtd_necessaria: 4, custo_unitario: 2500, custo_total: 1 });
    assert.equal(m.status, 'POR_ENCOMENDAR');
    assert.equal(m.custo_total, 10000);
    assert.equal(t.registros.atualizar(t.gestor1, 'materiais_acao', m.id, { qtd_necessaria: 6 }).custo_total, 15000);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: 'X', custo_unitario: 1.5 })).detalhes.erros.custo_unitario);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: 'X', status: 'PERDIDO' })).detalhes.erros.status);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: 'X', gps_lat: 91 })).detalhes.erros.gps_lat);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: '' })).detalhes.erros.item);
  } finally { t.fechar(); }
});

test('trava: material da ação — ação inexistente recusada, ação fixa, promotor só lê', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    const b = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Páscoa' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: 'nao-existe', item: 'X' })).detalhes.erros.acao_id);
    const m = t.registros.criar(t.gestor1, 'materiais_acao', { acao_id: a.id, item: 'Cartaz' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'materiais_acao', m.id, { acao_id: b.id })).detalhes.erros.acao_id);
    assert.throws(() => t.registros.criar(t.promotor1, 'materiais_acao', { acao_id: a.id, item: 'Y' }));
  } finally { t.fechar(); }
});

test('trava: KPIs da ação — lista validada (nome obrigatório, meta/atual ≥ 0, máx. 30) e normalizada', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal', kpis: JSON.stringify([{ nome: ' Kits vendidos ', meta: 100, atual: 40 }]) });
    assert.deepEqual(JSON.parse(String(a.kpis)), [{ nome: 'Kits vendidos', meta: 100, atual: 40, unidade: 'unid.' }]);
    assert.equal(t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Páscoa' }).kpis, '[]');
    const mau = (kpis: string) => erroDe(() => t.registros.atualizar(t.gestor1, 'acoes_campo', a.id, { kpis })).detalhes.erros.kpis;
    assert.ok(mau('[{"nome":"","meta":1}]'));
    assert.ok(mau('[{"nome":"X","meta":-1}]'));
    assert.ok(mau('[{"nome":"X","atual":"abc"}]'));
    assert.ok(mau('{"nome":"X"}'));
    assert.ok(mau('não é json'));
    assert.ok(mau(JSON.stringify(Array.from({ length: 31 }, () => ({ nome: 'X' })))));
    assert.throws(() => t.registros.atualizar(t.promotor1, 'acoes_campo', a.id, { kpis: '[]' }));
  } finally { t.fechar(); }
});
