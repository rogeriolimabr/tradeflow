// Contratos (réplica de Contrato/Contratos.jsx do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { totaisContrato } from '../src/modulos/organizacao/recursos/contratos.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: só o admin vê e altera contratos (gestor, promotor e cliente sem acesso)', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 1000 });
    const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    for (const u of [t.gestor1, t.promotor1, cliente]) {
      assert.equal(erroDe(() => t.registros.listar(u, 'contratos', {})).status, 403);
      assert.equal(erroDe(() => t.registros.criar(u, 'contratos', { cliente_id: t.emp1.id })).status, 403);
      assert.equal(erroDe(() => t.registros.criar(u, 'contrato_itens', { contrato_id: c.id, descricao: 'X' })).status, 403);
    }
  } finally { t.fechar(); }
});

test('trava: cliente obrigatório; nome vem do cadastro; número gerado e único', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { valor_mensal: 1 })).detalhes.erros.cliente_id);
    const c = t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, cliente_nome: 'Falso' });
    assert.equal(c.cliente_nome, 'Empresa Um');
    assert.match(String(c.numero), /^CTR-\d{6}$/);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp2.id, numero: c.numero })).status >= 400);
    assert.equal(t.registros.atualizar(t.admin, 'contratos', c.id, { numero: 'OUTRO' }).numero, c.numero);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, 'contratos', c.id, { cliente_id: t.emp2.id })).detalhes.erros.cliente_id);
  } finally { t.fechar(); }
});

test('trava: valores inteiros ≥ 0 (Kz), percentagens 0–100, duração 1–120, dias grátis 0–90, fim ≥ início', () => {
  const t = ambiente();
  try {
    const base = { cliente_id: t.emp1.id };
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, valor_mensal: -1 })).detalhes.erros.valor_mensal);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, valor_implantacao: 1.5 })).detalhes.erros.valor_implantacao);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, iva_percentagem: 101 })).detalhes.erros.iva_percentagem);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, duracao_meses: 0 })).detalhes.erros.duracao_meses);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, gratis_dias: 91 })).detalhes.erros.gratis_dias);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { ...base, data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes.erros.data_fim);
    const c = t.registros.criar(t.admin, 'contratos', base);
    assert.equal(c.status, 'RASCUNHO'); assert.equal(c.pacote, 'START'); assert.equal(c.iva_percentagem, 14); assert.equal(c.duracao_meses, 12);
  } finally { t.fechar(); }
});

test('regra pura: totais = implantação + mensal×meses + serviços; IVA e retenção arredondados', () => {
  const r = totaisContrato({ valor_implantacao: 100000, valor_mensal: 50000, duracao_meses: 12, iva_percentagem: 14, retencao_percentagem: 6.5 }, 25000);
  assert.equal(r.valor_total_kz, 725000);
  assert.equal(r.valor_iva_kz, 101500);
  assert.equal(r.valor_retencao_kz, 47125);
  assert.equal(r.valor_liquido_kz, 725000 + 101500 - 47125);
});

test('trava: serviços — total = valor×quantidade, sem repetidos, o contrato refaz os totais', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 10000, valor_implantacao: 5000, duracao_meses: 2, iva_percentagem: 10 });
    assert.equal(c.valor_total_kz, 25000);
    const it = t.registros.criar(t.admin, 'contrato_itens', { contrato_id: c.id, servico_id: 'S1', descricao: 'Check', quantidade: 3, valor: 1000, valor_total: 1 });
    assert.equal(it.valor_total, 3000);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contrato_itens', { contrato_id: c.id, servico_id: 's1', descricao: 'Outro', valor: 5 })).status >= 400);
    let atual = t.registros.obter(t.admin, 'contratos', c.id);
    assert.equal(atual.valor_itens_kz, 3000); assert.equal(atual.valor_total_kz, 28000);
    assert.equal(atual.valor_iva_kz, 2800); assert.equal(atual.valor_liquido_kz, 30800);
    t.registros.atualizar(t.admin, 'contrato_itens', it.id, { quantidade: 1 });
    atual = t.registros.obter(t.admin, 'contratos', c.id);
    assert.equal(atual.valor_total_kz, 26000);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contrato_itens', { contrato_id: 'inexistente', descricao: 'X' })).detalhes.erros.contrato_id);
  } finally { t.fechar(); }
});

test('trava: assinatura só com contrato guardado; ativa, carimba quem e quando; totais não se forjam; encerrado trava serviços', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, assinatura_cliente_url: 'https://exemplo.ao/assinatura.png' })).detalhes.erros.assinatura_cliente_url);
    const c = t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 100, valor_total_kz: 999, assinado_por: 'Eu' });
    assert.equal(c.valor_total_kz, 1200); assert.equal(c.assinado_por, null);
    const a = t.registros.atualizar(t.admin, 'contratos', c.id, { assinatura_cliente_url: 'https://exemplo.ao/assinatura.png' });
    assert.equal(a.status, 'ATIVO'); assert.equal(a.assinado_por, 'Empresa Um'); assert.ok(a.assinado_em);
    const b = t.registros.atualizar(t.admin, 'contratos', c.id, { observacao: 'x', assinado_por: 'Falso', assinado_em: '2000-01-01T00:00:00.000Z' });
    assert.equal(b.assinado_por, 'Empresa Um'); assert.equal(b.assinado_em, a.assinado_em);
    t.registros.atualizar(t.admin, 'contratos', c.id, { status: 'ENCERRADO' });
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'contrato_itens', { contrato_id: c.id, descricao: 'X' })).detalhes.erros.contrato_id);
  } finally { t.fechar(); }
});
