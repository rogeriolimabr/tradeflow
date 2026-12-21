// T61b — recurso quero_uso_assistente (réplica de UsoAssistente/consumirLimiteAssistente): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { montarServicos } from '../src/nucleo/servidor/contexto.ts';
import type { Config } from '../src/nucleo/servidor/config.ts';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const R = 'quero_uso_assistente';
const supervisor = (empresa_id: string) => ({ id: 'u-s1', nome: 'Supervisor 1', papel: 'supervisor', ativo: true, empresa_id });

test('trava: utilizador, dia e restantes vêm do servidor; 3.º uso deixa 0 restantes', () => {
  const t = ambiente();
  try {
    const u = t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'a1', user_id: 'outro', dia: '2000-01-01', restam: 99 });
    assert.equal(u.user_id, t.gestor1.id);
    assert.equal(u.dia, new Date().toISOString().slice(0, 10));
    assert.equal(u.restam, 2);
    t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'a2' });
    assert.equal(t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'a3' }).restam, 0);
  } finally { t.fechar(); }
});

test('trava: 4.º pedido do dia recusado (429) sem registar; TTS tem contador próprio', () => {
  const t = ambiente();
  try {
    for (const n of [1, 2, 3]) t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: `p${n}` });
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'p4' })).status, 429);
    assert.equal(t.registros.listar(t.gestor1, R, {}).itens.length, 3);
    assert.equal(t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'TTS', request_id: 't1' }).restam, 2);
  } finally { t.fechar(); }
});

test('trava: o limite é por utilizador; reenvio com o mesmo request_id recusado', () => {
  const t = ambiente();
  try {
    for (const n of [1, 2, 3]) t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: `g${n}` });
    assert.equal(t.registros.criar(supervisor(t.emp1.id), R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'x1' }).restam, 2);
    assert.ok(erroDe(() => t.registros.criar(supervisor(t.emp1.id), R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'x1' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: tipo inválido recusado; não se altera nem se arquiva', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'OUTRO', request_id: 'z1' })).status >= 400);
    const u = t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'z2' });
    assert.equal(erroDe(() => t.registros.atualizar(t.admin, R, u.id, { tipo: 'TTS' })).status, 409);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, R, u.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: sem ver_todos só se veem os próprios usos; a gestão vê todos', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'v1' });
    const sup = supervisor(t.emp1.id);
    assert.equal(t.registros.listar(sup, R, {}).itens.length, 0);
    t.registros.criar(sup, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: 'v2' });
    assert.equal(t.registros.listar(sup, R, {}).itens.length, 1);
    assert.equal(t.registros.listar(t.gestor1, R, {}).itens.length, 2);
  } finally { t.fechar(); }
});

test('trava: duas instâncias sobre a mesma base não passam do limite (contador único por restam)', () => {
  const t = ambiente();
  const cfg = { ...t.config, cookieSeguro: false, adminSenhaInicial: '', blobToken: '' } as Config;
  const store2 = criarArmazenamento(cfg);
  const s2 = montarServicos({ store: store2, config: cfg });
  try {
    let aceites = 0;
    for (const n of [1, 2, 3, 4]) {
      const srv = n % 2 ? t.registros : s2.registros;
      try { srv.criar(t.gestor1, R, { empresa_id: t.emp1.id, tipo: 'PERGUNTA', request_id: `r${n}` }); aceites++; } catch { /* recusado */ }
    }
    assert.ok(aceites >= 1 && aceites <= 3, `aceites: ${aceites}`);
    assert.ok(store2.todos(R).length <= 3);
  } finally { store2.fechar(); t.fechar(); }
});
