// Cobrança de pendências (réplica de CobrancaPendencia/MinhasPendencias do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id, colaborador_id: p2.id };
  const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
  const base = { colaborador_id: p1.id, resumo: 'Tens 2 pendências.', total_pendencias: 2 };
  return { ...t, r, p1, p2, promotor1, promotor2, cliente, base };
}

test('trava: o promotor não cria cobranças; o cliente não as vê', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'cobrancas_pendencias', t.base)).status, 403);
    t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    assert.equal(erroDe(() => t.r.listar(t.cliente, 'cobrancas_pendencias', {})).status, 403);
  } finally { t.fechar(); }
});

test('trava: a data é a de hoje no servidor e o estado nasce PENDENTE', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.gestor1, 'cobrancas_pendencias', { ...t.base, data: '2020-01-01', status: 'RESOLVIDO' });
    assert.equal(c.status, 'PENDENTE');
    assert.equal(c.data, new Date(Date.now() + 3600000).toISOString().slice(0, 10));
    assert.equal(t.r.atualizar(t.gestor1, 'cobrancas_pendencias', c.id, { data: '2020-01-01' }).data, c.data);
  } finally { t.fechar(); }
});

test('trava: uma cobrança por colaborador e dia', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: o colaborador só vê as suas cobranças', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    t.r.criar(t.gestor1, 'cobrancas_pendencias', { ...t.base, colaborador_id: t.p2.id });
    assert.equal(t.r.listar(t.promotor1, 'cobrancas_pendencias', {}).itens.length, 1);
    assert.equal(t.r.listar(t.promotor2, 'cobrancas_pendencias', {}).itens.length, 1);
    assert.equal(t.r.listar(t.gestor1, 'cobrancas_pendencias', {}).itens.length, 2);
  } finally { t.fechar(); }
});

test('trava: resolver exige texto ou foto; fica registado quem e quando', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { status: 'RESOLVIDO' })).detalhes.erros.resposta_mensagem);
    const r = t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { status: 'RESOLVIDO', resposta_mensagem: 'Fiz o check-out', respondido_por: 'outro' });
    assert.equal(r.status, 'RESOLVIDO');
    assert.equal(r.respondido_por, 'Promotor 1');
    assert.ok(r.respondido_em);
  } finally { t.fechar(); }
});

test('trava: o promotor não altera o que lhe é cobrado nem reabre', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { total_pendencias: 0 })).detalhes.erros.total_pendencias);
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { colaborador_id: t.p2.id })).detalhes.erros.colaborador_id);
    t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { status: 'RESOLVIDO', resposta_mensagem: 'feito' });
    assert.ok(erroDe(() => t.r.atualizar(t.promotor1, 'cobrancas_pendencias', c.id, { status: 'EM_RESOLUCAO' })).detalhes.erros.status);
    assert.equal(t.r.atualizar(t.gestor1, 'cobrancas_pendencias', c.id, { status: 'PENDENTE' }).status, 'PENDENTE');
  } finally { t.fechar(); }
});

test('trava: cobrança de outra empresa fica invisível', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'cobrancas_pendencias', t.base);
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.equal(t.r.listar(gestor2, 'cobrancas_pendencias', {}).itens.length, 0);
  } finally { t.fechar(); }
});
