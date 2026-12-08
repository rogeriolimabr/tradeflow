// Ficha de cadastro e crachá (réplica de FichaCadastro/CrachaDigital do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { estadoFicha, proximaMatricula, dadosCracha } from '../src/modulos/organizacao/recursos/fichas-cadastro.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const promotor2 = (t: ReturnType<typeof ambiente>) => ({ ...t.promotor1, id: 'u-p2', nome: 'Promotor 2' });

test('trava: nome e função obrigatórios', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'fichas_cadastro', { funcao: 'PROMOTOR' })).detalhes.erros.nome_completo);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana', funcao: 'CHEFE' })).detalhes.erros.funcao);
  } finally { t.fechar(); }
});

test('trava: matrícula TF-AAAA-NNNNN gerada pelo servidor, sequencial e que não muda', () => {
  const t = ambiente();
  try {
    const ano = new Date().getFullYear();
    const a = t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana', matricula: 'FALSA' });
    const b = t.registros.criar(promotor2(t), 'fichas_cadastro', { nome_completo: 'Bela' });
    assert.equal(a.matricula, `TF-${ano}-00001`);
    assert.equal(b.matricula, `TF-${ano}-00002`);
    const c = t.registros.atualizar(t.promotor1, 'fichas_cadastro', a.id, { matricula: 'TF-X', nome_completo: 'Ana Maria' });
    assert.equal(c.matricula, a.matricula);
  } finally { t.fechar(); }
});

test('trava: estado calculado (sem foto pendente; foto + BI + nascimento completo)', () => {
  const t = ambiente();
  try {
    const f = t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana', status: 'COMPLETO' });
    assert.equal(f.status, 'PENDENTE_FOTO');
    const g = t.registros.atualizar(t.promotor1, 'fichas_cadastro', f.id, { foto_3x4_url: 'https://exemplo.ao/f.jpg' });
    assert.equal(g.status, 'INCOMPLETO');
    const h = t.registros.atualizar(t.promotor1, 'fichas_cadastro', f.id, { bi_numero: '001234LA045', data_nascimento: '1995-05-10' });
    assert.equal(h.status, 'COMPLETO');
  } finally { t.fechar(); }
});

test('trava: uma ficha por utilizador; o dono é sempre quem cria (promotor)', () => {
  const t = ambiente();
  try {
    const f = t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana', user_id: 'outro' });
    assert.equal(f.user_id, t.promotor1.id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana 2' })).detalhes.erros.user_id);
  } finally { t.fechar(); }
});

test('trava: promotor só vê e altera a sua ficha; gestão vê todas; cliente sem acesso', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana' });
    t.registros.criar(promotor2(t), 'fichas_cadastro', { nome_completo: 'Bela' });
    assert.equal(t.registros.listar(t.promotor1, 'fichas_cadastro', {}).itens.length, 1);
    assert.equal(t.registros.listar(t.gestor1, 'fichas_cadastro', {}).itens.length, 2);
    assert.ok(erroDe(() => t.registros.atualizar(promotor2(t), 'fichas_cadastro', a.id, { nome_completo: 'X' })).status >= 400);
    const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(erroDe(() => t.registros.listar(cliente, 'fichas_cadastro', {})).status, 403);
  } finally { t.fechar(); }
});

test('trava: contrato, salário, cliente e ponto só a gestão altera', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.promotor1, 'fichas_cadastro', { nome_completo: 'Ana' });
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'fichas_cadastro', a.id, { salario_base_kz: 999999 })).detalhes.erros.salario_base_kz);
    assert.ok(erroDe(() => t.registros.criar(promotor2(t), 'fichas_cadastro', { nome_completo: 'B', salario_base_kz: 5 })).detalhes.erros.salario_base_kz);
    const g = t.registros.atualizar(t.gestor1, 'fichas_cadastro', a.id, { salario_base_kz: 150000, cliente_id: t.emp1.id, ponto_digital_ativo: false });
    assert.equal(g.salario_base_kz, 150000);
    assert.equal(g.cliente_nome, 'Empresa Um');
    assert.equal(g.ponto_digital_ativo, false);
  } finally { t.fechar(); }
});

test('trava: valores em Kz inteiros não negativos; datas coerentes', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fichas_cadastro', { nome_completo: 'A', salario_base_kz: -1 })).detalhes.erros.salario_base_kz);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fichas_cadastro', { nome_completo: 'A', subsidio_transporte_kz: 10.5 })).detalhes.erros.subsidio_transporte_kz);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fichas_cadastro', { nome_completo: 'A', bi_data_emissao: '2026-05-01', bi_data_validade: '2026-04-01' })).detalhes.erros.bi_data_validade);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'fichas_cadastro', { nome_completo: 'A', data_admissao: '2026-05-01', data_fim_contrato: '2026-04-01' })).detalhes.erros.data_fim_contrato);
  } finally { t.fechar(); }
});

test('regras puras: estado, matrícula e dados do crachá (sem salário nem IBAN)', () => {
  assert.equal(estadoFicha({}), 'PENDENTE_FOTO');
  assert.equal(proximaMatricula(2026, ['TF-2026-00007', 'TF-2025-00099']), 'TF-2026-00008');
  assert.equal(proximaMatricula(2027, ['TF-2026-00007']), 'TF-2027-00001');
  const d = dadosCracha({ matricula: 'TF-2026-00001', nome_completo: 'Ana', funcao: 'OUTRO', funcao_personalizada: 'Merchandiser', bi_numero: '1', bi_data_validade: '2030-01-01', salario_base_kz: 5, iban: 'AO06' });
  assert.deepEqual(d, { matricula: 'TF-2026-00001', nome: 'Ana', funcao: 'Merchandiser', bi: '1', validade: '2030-01-01' });
});
