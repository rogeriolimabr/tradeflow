// T33d — leitura da própria carteira (réplica de getMyWallet): só leitura, só a da própria empresa, só com permissão de ler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { minhaCarteira, ErroCarteira } from '../src/modulos/organizacao/carteira-servidor.ts';

function cenario() {
  const t = ambiente();
  const c1 = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
  t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp2.id });
  const mov = t.registros.criar(t.admin, 'transacoes_carteira', { carteira_id: c1.id, valor_kz: 5000 });
  t.registros.executarAcao(t.admin, 'transacoes_carteira', String(mov.id), 'aprovar');
  return { ...t, c1 };
}

test('trava: o administrador lê a carteira do cliente indicado, com saldo e movimentos do servidor', () => {
  const t = cenario();
  try {
    const r = minhaCarteira(t, t.admin, { cliente_id: t.emp1.id });
    assert.equal(r.carteira?.cliente_id, t.emp1.id);
    assert.equal(r.carteira?.saldo_kz, 5000);
    assert.equal(r.movimentos.length, 1);
    assert.deepEqual([r.movimentos[0]?.tipo, r.movimentos[0]?.estado, r.movimentos[0]?.valor_kz], ['RECARGA', 'CONFIRMADO', 5000]);
  } finally { t.fechar(); }
});

test('trava: sem cliente indicado o administrador (sem empresa) recebe 422; sem carteira, resposta vazia', () => {
  const t = cenario();
  try {
    assert.throws(() => minhaCarteira(t, t.admin), (e: Error) => e instanceof ErroCarteira && e.status === 422);
    const vazia = t.registros.criar(t.admin, 'empresas', { nome: 'Empresa Três' });
    assert.deepEqual(minhaCarteira(t, t.admin, { cliente_id: vazia.id }), { carteira: null, movimentos: [] });
  } finally { t.fechar(); }
});

test('trava: quem não pode ler carteiras é recusado', () => {
  const t = cenario();
  try {
    assert.throws(() => minhaCarteira(t, t.gestor1, { cliente_id: t.emp1.id }));
    assert.throws(() => minhaCarteira(t, t.promotor1));
  } finally { t.fechar(); }
});

test('trava: com permissão de ler, quem não é administrador vê só a carteira da própria empresa (o cliente_id da consulta é ignorado)', () => {
  const t = cenario();
  try {
    const permitido = { store: t.store, registros: { exigir: () => undefined } }; // permissão concedida por função configurada
    const g2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    const r = minhaCarteira(permitido, g2, { cliente_id: t.emp1.id });
    assert.equal(r.carteira?.cliente_id, t.emp2.id);
    assert.deepEqual(r.movimentos, []); // os movimentos da Empresa Um nunca aparecem
    const semEmpresa = { ...g2, empresa_id: null };
    assert.throws(() => minhaCarteira(permitido, semEmpresa), (e: Error) => e instanceof ErroCarteira && e.status === 422);
  } finally { t.fechar(); }
});

// T33e — débito diário de todas as carteiras.
import { debitarCarteiras } from '../src/modulos/organizacao/carteira-debito.ts';

test('T33e: debita todas as carteiras com contrato, conta as sem contrato e repetir no mesmo dia não debita', () => {
  const t = cenario();
  try {
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 30000, status: 'ATIVO' });
    const r1 = debitarCarteiras(t, t.admin);
    assert.deepEqual(r1, { carteiras: 2, debitadas: 1, ja_debitadas_ou_bloqueadas: 0, sem_contrato: 1, total_debitado_kz: 1000 });
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c1.id)).saldo_kz, 4000);
    const r2 = debitarCarteiras(t, t.admin);
    assert.deepEqual([r2.debitadas, r2.ja_debitadas_ou_bloqueadas, r2.sem_contrato, r2.total_debitado_kz], [0, 1, 1, 0]);
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c1.id)).saldo_kz, 4000);
  } finally { t.fechar(); }
});

test('T33e: quem não é administrador é recusado (403) e nada é debitado', () => {
  const t = cenario();
  try {
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 30000, status: 'ATIVO' });
    assert.throws(() => debitarCarteiras(t, t.gestor1), (e: Error) => e instanceof ErroCarteira && e.status === 403);
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(t.c1.id)).saldo_kz, 5000);
  } finally { t.fechar(); }
});

// T33f — carteira automática do 1.º mês.
import { abrirCarteiraPrimeiroMes } from '../src/modulos/organizacao/carteira-primeiro-mes.ts';

test('T33f: abre a carteira com 1 mensalidade (ativa, sem débito) e repetir não duplica', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 330000, status: 'ATIVO' });
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, numero: 'CTR-S', valor_mensal: 999999, status: 'SUSPENSO' });
    const r = abrirCarteiraPrimeiroMes(t, t.admin, t.emp1.id);
    assert.equal(r.criada, true); assert.equal(r.saldo_kz, 330000);
    const c = t.registros.obter(t.admin, 'carteiras_cliente', String(r.carteira_id));
    assert.deepEqual([c.saldo_kz, c.estado, c.total_debitado_kz], [330000, 'ativo', 0]);
    const outra = abrirCarteiraPrimeiroMes(t, t.admin, t.emp1.id);
    assert.deepEqual([outra.criada, outra.carteira_id], [false, r.carteira_id]);
    assert.equal(t.registros.listar(t.admin, 'transacoes_carteira', {}).itens.length, 1);
  } finally { t.fechar(); }
});

test('#298: carteira sem saldo nem movimentos (falha a meio) é completada no reenvio, sem duplicar', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.admin, 'contratos', { cliente_id: t.emp1.id, valor_mensal: 330000, status: 'ATIVO' });
    const c = t.registros.criar(t.admin, 'carteiras_cliente', { cliente_id: t.emp1.id });
    const r = abrirCarteiraPrimeiroMes(t, t.admin, t.emp1.id);
    assert.deepEqual([r.criada, r.carteira_id, r.saldo_kz], [false, String(c.id), 330000]);
    assert.equal(t.registros.obter(t.admin, 'carteiras_cliente', String(c.id)).saldo_kz, 330000);
    const outra = abrirCarteiraPrimeiroMes(t, t.admin, t.emp1.id);
    assert.equal(outra.saldo_kz, 330000);
    assert.equal(t.registros.listar(t.admin, 'transacoes_carteira', {}).itens.length, 1);
  } finally { t.fechar(); }
});

test('T33f: sem contrato ativo → 409 (não inventa valor); não administrador → 403; sem cliente → 422', () => {
  const t = ambiente();
  try {
    assert.throws(() => abrirCarteiraPrimeiroMes(t, t.admin, t.emp1.id), (e: Error) => e instanceof ErroCarteira && e.status === 409);
    assert.equal(t.registros.listar(t.admin, 'carteiras_cliente', {}).itens.length, 0);
    assert.throws(() => abrirCarteiraPrimeiroMes(t, t.gestor1, t.emp1.id), (e: Error) => e instanceof ErroCarteira && e.status === 403);
    assert.throws(() => abrirCarteiraPrimeiroMes(t, t.admin, ''), (e: Error) => e instanceof ErroCarteira && e.status === 422);
  } finally { t.fechar(); }
});
