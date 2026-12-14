// Execução do roteiro da ação (ExecucaoRoteiroCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: passo único por pessoa, horas e nome do servidor, concluído só a supervisão corrige com motivo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const base = { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: 'p1', roteiro_titulo: 'Montar expositor' };
    const e = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r1', resposta: 'ok', pessoa_nome: 'X', pontos_ganhos: 99, concluido_em: '2020-01-01T00:00:00Z' });
    assert.equal(e.pessoa_nome, 'Ana');
    assert.equal(e.pontos_ganhos, 0);
    assert.ok(e.iniciado_em);
    assert.ok(!e.concluido_em);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r1' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r2' })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, roteiro_item_id: 'p2', request_id: 'r3', acao_id: 'nao-existe' })).detalhes?.erros?.acao_id);
    const c = t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { concluido: true });
    assert.ok(c.concluido_em);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { resposta: 'novo' })).detalhes?.erros?.motivo_correcao);
    const f = t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { resposta: 'novo', motivo_correcao: 'Erro de digitação' });
    assert.equal(f.corrigido, true);
    assert.ok(String(f.valor_anterior).includes('ok'));
    // a promotora não corrige o seu passo concluído
    const pr = { ...t.promotor1, colaborador_id: String(ana.id) };
    const meu = t.registros.criar(pr, 'execucoes_roteiro_campo', { acao_id: acao.id, roteiro_item_id: 'p9', request_id: 'r9', concluido: true });
    assert.equal(meu.colaborador_id, ana.id);
    const e2 = erroDe(() => t.registros.atualizar(pr, 'execucoes_roteiro_campo', String(meu.id), { resposta: 'outra', motivo_correcao: 'Quero mudar' }));
    assert.equal(e2.status, 422);
    assert.ok(e2.detalhes?.erros?.motivo_correcao);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'execucoes_roteiro_campo', String(e.id))).status >= 400);
  } finally { t.fechar(); }
});
