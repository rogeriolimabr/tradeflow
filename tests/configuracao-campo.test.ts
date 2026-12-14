// Configuração do campo (ConfiguracaoNavegacao, ConfiguracaoSistemaCampo, LogConfiguracaoCampo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: navegação com chave única, só a gestão grava, todos leem, desativa-se', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'configuracao_navegacao_campo', { chave: ' ', rota: '/x', nome_exibicao: 'X' })).status >= 400);
    const n = t.registros.criar(t.gestor1, 'configuracao_navegacao_campo', { chave: ' hoje ', rota: '/hoje', nome_exibicao: 'Hoje' });
    assert.equal(n.chave, 'hoje'); assert.equal(n.ativo, true);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'configuracao_navegacao_campo', { chave: 'hoje', rota: '/h2', nome_exibicao: 'H2' })).detalhes?.erros?.chave);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'configuracao_navegacao_campo', { chave: 'p', rota: '/p', nome_exibicao: 'P' })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'configuracao_navegacao_campo', {}).itens?.length, 1);
    assert.equal(t.registros.atualizar(t.gestor1, 'configuracao_navegacao_campo', n.id, { ativo: false }).ativo, false);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'configuracao_navegacao_campo', n.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: definição do sistema valida o valor pelo tipo, chave única, grava quem/quando e deixa log; promotor não vê', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'configuracao_sistema_campo', { chave: 'a', tipo: 'boolean', valor: 'talvez' })).detalhes?.erros?.valor);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'configuracao_sistema_campo', { chave: 'a', tipo: 'number', valor: 'abc' })).detalhes?.erros?.valor);
    const c = t.registros.criar(t.gestor1, 'configuracao_sistema_campo', { chave: 'exigir_foto', tipo: 'boolean', valor: 'true' });
    assert.ok(c.atualizado_em); assert.equal(c.atualizado_por_id, t.gestor1.id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'configuracao_sistema_campo', { chave: 'exigir_foto', tipo: 'boolean', valor: 'false' })).detalhes?.erros?.chave);
    t.registros.atualizar(t.gestor1, 'configuracao_sistema_campo', c.id, { valor: 'false' });
    t.registros.atualizar(t.gestor1, 'configuracao_sistema_campo', c.id, { descricao: 'sem mudar o valor' });
    const log = t.registros.listar(t.gestor1, 'log_configuracao_campo', {}).itens ?? [];
    assert.equal(log.length, 2);
    assert.ok(log.every((l) => l.usuario_id === t.gestor1.id && l.data_hora));
    assert.ok(erroDe(() => t.registros.listar(t.promotor1, 'configuracao_sistema_campo', {})).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'configuracao_sistema_campo', c.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: log de configuração é imutável e não se apaga', () => {
  const t = ambiente();
  try {
    const l = t.registros.criar(t.gestor1, 'log_configuracao_campo', { tipo: 'MENU', resumo: ' Menu alterado ' });
    assert.equal(l.resumo, 'Menu alterado'); assert.equal(l.usuario_id, t.gestor1.id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'log_configuracao_campo', l.id, { resumo: 'outro' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'log_configuracao_campo', l.id)).status >= 400);
  } finally { t.fechar(); }
});
