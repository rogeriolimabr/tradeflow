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
