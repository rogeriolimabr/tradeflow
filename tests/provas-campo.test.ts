// Provas de produto (ProvaCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: ação, produto obrigatórios; quantidade positiva; nomes e acesso da promotora vêm do servidor', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const p = t.registros.criar(t.gestor1, 'provas_campo', { acao_id: acao.id, colaborador_id: ana.id, produto_nome: 'Sumo', acao_nome: 'X', promotora_nome: 'Y', promotora_user_id: 'z' });
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.equal(p.promotora_nome, 'Ana');
    assert.equal(p.promotora_user_id, t.gestor1.id);
    assert.equal(p.quantidade, 1);
    assert.ok(p.data);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'provas_campo', { acao_id: acao.id, produto_nome: 'Sumo', quantidade: 0 })).detalhes?.erros?.quantidade);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'provas_campo', { acao_id: acao.id, produto_nome: '' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'provas_campo', { acao_id: 'nao-existe', produto_nome: 'Sumo' })).detalhes?.erros?.acao_id);
    const o = t.registros.atualizar(t.gestor1, 'provas_campo', String(p.id), { feedback_consumidor: 'Gostou', promotora_nome: 'Outra' });
    assert.equal(o.feedback_consumidor, 'Gostou');
    assert.equal(o.promotora_nome, 'Ana');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'provas_campo', String(p.id), { acao_id: 'outra' })).status >= 400);
  } finally { t.fechar(); }
});
