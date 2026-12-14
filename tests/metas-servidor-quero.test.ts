// T60c — apuramento de metas lido do servidor: eventos por vendedor da venda, mês de Luanda, só metas ATIVAS, vendedor só as suas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { apuramentoDeMetas, ErroMeta } from '../src/modulos/quero/metas-servidor.ts';

function cenario() {
  const t = ambiente();
  t.store.db.exec('PRAGMA foreign_keys = OFF'); // vendas e eventos de teste sem pedido real
  const base = { empresa_id: t.emp1.id, criado_em: '2026-12-02T08:00:00Z', atualizado_em: '2026-12-02T08:00:00Z', arquivado: 0, versao: 1 };
  const venda = (id: string, vendedor: string) => t.store.inserir('quero_vendas', { ...base, id, numero: `VD-${id}`, pedido_id: `p-${id}`, vendedor_id: vendedor, data: '2026-12-02T10:00:00Z', valor_reconhecido: 0, valor_cancelado: 0, valor_liquido: 0, status: 'CONFIRMADA' });
  const evento = (venda_id: string, tipo: string, valor: number, data_hora: string, n: string) => t.store.inserir('quero_eventos_venda', { ...base, venda_id, tipo, valor, data_hora, mes: data_hora.slice(0, 7), request_id: `EV:${n}` });
  const meta = (user_id: string, valor_meta: number, status = 'ATIVA', periodo = '2026-12') => t.store.inserir('quero_metas_comerciais', { ...base, user_id, periodo, tipo: 'VENDAS', valor_meta, unidade: 'Kz', status, is_teste: 0 });
  return { ...t, venda, evento, meta };
}

test('trava: eventos entram no mês de Luanda, com cumprimento só da meta ativa', () => {
  const t = cenario();
  try {
    t.venda('a', 'u-v1'); t.venda('b', 'u-v2');
    t.evento('a', 'RECONHECIMENTO', 10000, '2026-12-02T10:00:00Z', '1');
    t.evento('a', 'CANCELAMENTO_VENDA', -2500, '2026-12-05T10:00:00Z', '2');
    t.evento('a', 'RECONHECIMENTO', 999, '2026-11-30T23:30:00Z', '3'); // 00:30 de 1/12 em Luanda → conta em dezembro
    t.evento('b', 'RECONHECIMENTO', 4000, '2026-11-20T10:00:00Z', '4'); // novembro: fora
    t.meta('u-v1', 20000); t.meta('u-v1', 99, 'RASCUNHO', '2026-11');
    const r = apuramentoDeMetas(t, t.gestor1, { mes: '2026-12' });
    assert.equal(r.vendedores.length, 1);
    assert.deepEqual([r.vendedores[0]?.user_id, r.vendedores[0]?.resultado, r.vendedores[0]?.cumprimento_percent, r.total], ['u-v1', 8499, 42.5, 8499]);
  } finally { t.fechar(); }
});

test('trava: gestão filtra por vendedor; promotor não apura; mês inválido recusa; outra empresa não entra', () => {
  const t = cenario();
  try {
    t.venda('a', 'u-v1'); t.venda('b', 'u-v2');
    t.evento('a', 'RECONHECIMENTO', 100, '2026-12-02T10:00:00Z', '1');
    t.evento('b', 'RECONHECIMENTO', 700, '2026-12-02T10:00:00Z', '2');
    t.store.inserir('quero_eventos_venda', { empresa_id: t.emp2.id, criado_em: 'x', atualizado_em: 'x', arquivado: 0, versao: 1, venda_id: 'a', tipo: 'RECONHECIMENTO', valor: 5000, data_hora: '2026-12-02T10:00:00Z', mes: '2026-12', request_id: 'EV:outra' });
    const doGestor = apuramentoDeMetas(t, t.gestor1, { mes: '2026-12' });
    assert.equal(doGestor.total, 800);
    const filtrado = apuramentoDeMetas(t, t.gestor1, { mes: '2026-12', vendedor_id: 'u-v2' });
    assert.deepEqual(filtrado.vendedores.map((v) => v.user_id), ['u-v2']);
    const supervisor = { id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    assert.equal(apuramentoDeMetas(t, supervisor, { mes: '2026-12' }).total, 800);
    assert.throws(() => apuramentoDeMetas(t, t.promotor1, {}), (e: Error) => (e as Error & { status?: number }).status === 403);
    assert.throws(() => apuramentoDeMetas(t, t.gestor1, { mes: '12/2026' }), (e: Error) => e instanceof ErroMeta && e.status === 400);
  } finally { t.fechar(); }
});

test('serviço quero.apurarMetasMes devolve o apuramento e traduz erros em HTTP', () => {
  const t = cenario();
  try {
    t.venda('a', 'u-v1');
    t.evento('a', 'RECONHECIMENTO', 300, '2026-12-02T10:00:00Z', '1');
    const r = t.quero.apurarMetasMes(t.gestor1, { mes: '2026-12' });
    assert.equal(r.total, 300);
    assert.throws(() => t.quero.apurarMetasMes(t.gestor1, { mes: 'x' }), (e: Error & { status?: number }) => e.status === 400);
  } finally { t.fechar(); }
});

test('T60f: vendedor (função do cadastro da equipa) só apura as suas metas, mesmo pedindo outro vendedor', () => {
  const t = cenario();
  try {
    t.venda('a', t.promotor1.id); t.venda('b', 'u-v2');
    t.evento('a', 'RECONHECIMENTO', 100, '2026-12-02T10:00:00Z', '1');
    t.evento('b', 'RECONHECIMENTO', 700, '2026-12-02T10:00:00Z', '2');
    const cad = (estado: string, funcao = 'VENDEDOR') => ({ matricula: `M${estado}`, empresa_id: t.emp1.id, criado_em: 'x', atualizado_em: 'x', arquivado: 0, versao: 1, nome: 'V', email: `v-${estado}@x.ao`, funcao, estado_acesso: estado, user_id: t.promotor1.id });
    assert.throws(() => apuramentoDeMetas(t, t.promotor1, { mes: '2026-12' }), (e: Error & { status?: number }) => e.status === 403); // sem cadastro: continua recusado
    t.store.inserir('cadastros_equipa', { id: 'c-inativo', ...cad('INATIVO') });
    assert.throws(() => apuramentoDeMetas(t, t.promotor1, { mes: '2026-12' }), (e: Error & { status?: number }) => e.status === 403);
    t.store.inserir('cadastros_equipa', { id: 'c-ativo', ...cad('ATIVO') });
    const r = apuramentoDeMetas(t, t.promotor1, { mes: '2026-12', vendedor_id: 'u-v2' });
    assert.equal(r.total, 100); // pediu u-v2, recebe só o seu
  } finally { t.fechar(); }
});

test('T60g: o apuramento traz o nome do vendedor (cadastro da equipa ativo, senão utilizador, senão null)', () => {
  const t = cenario();
  try {
    t.venda('a', 'u-v1'); t.venda('b', t.promotor1.id); t.venda('c', 'u-v3');
    t.evento('a', 'RECONHECIMENTO', 100, '2026-12-02T10:00:00Z', '1');
    t.evento('b', 'RECONHECIMENTO', 200, '2026-12-02T10:00:00Z', '2');
    t.evento('c', 'RECONHECIMENTO', 300, '2026-12-02T10:00:00Z', '3');
    t.store.inserir('cadastros_equipa', { id: 'c-n', matricula: 'MN', empresa_id: t.emp1.id, criado_em: 'x', atualizado_em: 'x', arquivado: 0, versao: 1, nome: 'Ana Vendedora', email: 'ana@x.ao', funcao: 'VENDEDOR', estado_acesso: 'ATIVO', user_id: 'u-v1' });
    const r = apuramentoDeMetas(t, t.gestor1, { mes: '2026-12' });
    const nome = (id: string) => r.vendedores.find((v) => v.user_id === id)?.nome;
    assert.equal(nome('u-v1'), 'Ana Vendedora');
    assert.equal(nome('u-v3'), null); // sem cadastro nem utilizador: o ecrã mostra o id
  } finally { t.fechar(); }
});
