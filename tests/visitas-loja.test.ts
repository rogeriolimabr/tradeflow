// Resumo da visita (VisitaLoja do Base44): totais, saúde e relatório obrigatório vêm do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: relatório obrigatório para fechar; totais, saúde, alertas e pontos do servidor; não se arquiva', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    // tipo-unknown: campos extra livres de um item de teste
    const item = (n: number, extra: Record<string, unknown> = {}) => t.registros.criar(t.gestor1, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: `P${n}`, estoque_qtd: 10, frente_unidades: 2, frente_facas: 3, ...extra });
    item(1); item(2, { estoque_qtd: 0 });
    const base = { acao_id: acao.id, ponto: ' Kero ', foto_uri: 'x.jpg' };
    const e = erroDe(() => t.registros.criar(t.gestor1, 'visitas_loja', { ...base, status: 'CONCLUIDO' }));
    assert.ok(e.status >= 400);
    assert.match(e.detalhes?.erros?.status ?? '', /Faltam 3/);
    const env = t.registros.criar(t.gestor1, 'visitas_loja', { ...base, indice_saude: 99, stock_total: 99, data: '2020-01-01' });
    assert.equal(env.status, 'ENVIADO');
    assert.equal(env.ponto, 'Kero');
    assert.equal(env.relatorio_completo, false);
    assert.equal(env.stock_total, 10);
    assert.equal(env.itens_em_rutura, 1);
    assert.notEqual(env.data, '2020-01-01');
    assert.notEqual(env.indice_saude, 99);
    assert.match(String(env.alertas), /1 produto\(s\) em rutura/);
    for (const n of [3, 4, 5]) item(n);
    const ok = t.registros.atualizar(t.gestor1, 'visitas_loja', String(env.id), { status: 'CONCLUIDO' });
    assert.equal(ok.status, 'CONCLUIDO');
    assert.equal(ok.relatorio_completo, true);
    assert.equal(ok.pontos_ganhos, 6 + 3 + 2);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'visitas_loja', String(env.id), { ponto: 'Outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'visitas_loja', String(env.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só a supervisão valida; visita validada e visita de outro dia só a supervisão altera', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const pAna = { ...t.promotor1, colaborador_id: ana.id };
    for (let n = 1; n <= 5; n += 1) t.registros.criar(pAna, 'estoque_loja_itens', { acao_id: acao.id, ponto: 'Kero', produto_nome: `P${n}`, estoque_qtd: 10, frente_unidades: 2 });
    const v = t.registros.criar(pAna, 'visitas_loja', { acao_id: acao.id, ponto: 'Kero', foto_uri: 'x.jpg' });
    assert.equal(v.colaborador_id, ana.id);
    assert.ok(erroDe(() => t.registros.atualizar(pAna, 'visitas_loja', String(v.id), { status: 'VALIDADO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(pAna, 'visitas_loja', { acao_id: acao.id, ponto: 'Outra', foto_uri: 'x.jpg', status: 'VALIDADO' })).status >= 400);
    assert.equal(t.registros.atualizar(pAna, 'visitas_loja', String(v.id), { status: 'CONCLUIDO' }).status, 'CONCLUIDO');
    assert.equal(t.registros.atualizar(t.gestor1, 'visitas_loja', String(v.id), { status: 'VALIDADO' }).status, 'VALIDADO');
    assert.ok(erroDe(() => t.registros.atualizar(pAna, 'visitas_loja', String(v.id), { observacoes: 'depois' })).status >= 400);
    const w = t.registros.criar(pAna, 'visitas_loja', { acao_id: acao.id, ponto: 'Kero', foto_uri: 'x.jpg' });
    const antigo = t.store.obter('visitas_loja', String(w.id));
    assert.ok(antigo);
    t.store.substituir('visitas_loja', { ...antigo, data: '2020-01-01' });
    assert.ok(erroDe(() => t.registros.atualizar(pAna, 'visitas_loja', String(w.id), { observacoes: 'tarde' })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'visitas_loja', String(w.id), { observacoes: 'ok' }).observacoes, 'ok');
  } finally { t.fechar(); }
});
