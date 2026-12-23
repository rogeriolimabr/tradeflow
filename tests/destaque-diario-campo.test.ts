// Destaque diário (DestaqueDiarioCampo): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { errosDestaque, lancamentosDoDestaque, pontosDoDestaque } from '../src/modulos/campo/destaque-diario.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: pontos de origem e erros por tipo', () => {
  assert.equal(pontosDoDestaque(undefined), 10);
  assert.equal(pontosDoDestaque(0), 10);
  assert.equal(pontosDoDestaque('abc'), 10);
  assert.equal(pontosDoDestaque(25), 25);
  assert.equal(pontosDoDestaque(99999), 1000);
  assert.deepEqual(errosDestaque({ tipo: 'PROMOTORA', motivo: 'Venceu', pessoaId: 'a', lojaNome: '', quemDestacaId: 'b' }), {});
  assert.ok(errosDestaque({ tipo: 'PROMOTORA', motivo: 'x', pessoaId: '', lojaNome: '', quemDestacaId: null }).colaborador_id);
  assert.ok(errosDestaque({ tipo: 'PROMOTORA', motivo: 'x', pessoaId: 'a', lojaNome: '', quemDestacaId: 'a' }).colaborador_id);
  assert.ok(errosDestaque({ tipo: 'LOJA', motivo: 'x', pessoaId: '', lojaNome: ' ', quemDestacaId: null }).loja_nome);
  assert.deepEqual(errosDestaque({ tipo: 'LOJA', motivo: 'x', pessoaId: '', lojaNome: 'Kero Viana', quemDestacaId: null }), {});
  assert.ok(errosDestaque({ tipo: 'X', motivo: '', pessoaId: 'a', lojaNome: '', quemDestacaId: null }).motivo);
});

test('trava: só a supervisão destaca, um por dia e tipo, nomes e origem do servidor, tipo e dia não mudam', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia' });
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const d = t.registros.criar(t.gestor1, 'destaques_diarios_campo', { colaborador_id: ana.id, acao_id: acao.id, motivo: ' Melhor vendas ', pessoa_nome: 'X', origem: 'AUTO', criado_por_nome: 'Falso' });
    assert.equal(d.tipo, 'PROMOTORA');
    assert.equal(d.pessoa_nome, 'Ana');
    assert.equal(d.acao_nome, 'Natal Kero');
    assert.equal(d.motivo, 'Melhor vendas');
    assert.equal(d.pontos, 10);
    assert.equal(d.origem, 'MANUAL');
    assert.equal(d.criado_por_nome, 'Gestor 1');
    assert.ok(d.dia && d.data_hora);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'destaques_diarios_campo', { colaborador_id: bia.id, motivo: 'Outra' })).status >= 400);
    const loja = t.registros.criar(t.gestor1, 'destaques_diarios_campo', { tipo: 'LOJA', loja_nome: 'Kero Viana', motivo: 'Melhor montra', pontos: 20 });
    assert.equal(loja.pessoa_nome, 'Kero Viana');
    assert.equal(loja.pontos, 20);
    // Pontos no ranking: a promotora ganha um evento DESTAQUE_DIA (10, ligado ao destaque); a loja não tem pessoa e não pontua.
    const evs = t.store.todos('eventos_performance_campo').filter((e) => e.tipo === 'DESTAQUE_DIA');
    assert.equal(evs.length, 1);
    assert.equal(evs[0]?.colaborador_id, ana.id);
    assert.equal(evs[0]?.pontos, 10);
    assert.equal(evs[0]?.origem_id, d.id);
    const troca = t.registros.atualizar(t.gestor1, 'destaques_diarios_campo', String(d.id), { colaborador_id: bia.id, motivo: 'Afinal a Bia' });
    assert.equal(troca.pessoa_nome, 'Bia');
    // #452: trocar a pessoa estorna a Ana e dá os pontos à Bia; mudar os pontos acerta a diferença; repetir não duplica.
    const total = (id: string) => t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === id && e.origem_id === d.id).reduce((s, e) => s + Number(e.pontos), 0);
    assert.equal(total(String(ana.id)), 0);
    assert.equal(total(String(bia.id)), 10);
    t.registros.atualizar(t.gestor1, 'destaques_diarios_campo', String(d.id), { pontos: 30 });
    assert.equal(total(String(bia.id)), 30);
    t.registros.atualizar(t.gestor1, 'destaques_diarios_campo', String(d.id), { motivo: 'Só o motivo' });
    assert.equal(total(String(bia.id)), 30);
    assert.equal(t.store.todos('eventos_performance_campo').filter((e) => e.origem_id === d.id).length, 4);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'destaques_diarios_campo', String(d.id), { tipo: 'LOJA', loja_nome: 'X' })).detalhes?.erros?.tipo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'destaques_diarios_campo', { dia: '2026-01-01', colaborador_id: ana.id })).detalhes?.erros?.motivo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'destaques_diarios_campo', { dia: '2026-01-01', colaborador_id: 'nao-existe', motivo: 'x' })).detalhes?.erros?.colaborador_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'destaques_diarios_campo', { dia: '2026-01-02', colaborador_id: ana.id, motivo: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'destaques_diarios_campo', String(d.id))).status >= 400);
  } finally { t.fechar(); }
});

test('regras puras: lançamentos que acertam o ranking com o destaque (#452)', () => {
  assert.deepEqual(lancamentosDoDestaque('d', { colaborador_id: 'a', pontos: 10 }, []), [{ colaborador_id: 'a', tipo: 'DESTAQUE_DIA', pontos: 10, chave: 'DESTAQUE:d' }]);
  assert.deepEqual(lancamentosDoDestaque('d', { colaborador_id: 'a', pontos: 10 }, [{ colaborador_id: 'a', pontos: 10 }]), []);
  assert.deepEqual(lancamentosDoDestaque('d', null, []), []);
  const troca = lancamentosDoDestaque('d', { colaborador_id: 'b', pontos: 10 }, [{ colaborador_id: 'a', pontos: 10 }]);
  assert.deepEqual(troca.map((l) => [l.colaborador_id, l.tipo, l.pontos]).sort(), [['a', 'ESTORNO_DESTAQUE_DIA', -10], ['b', 'DESTAQUE_DIA', 10]]);
  assert.equal(new Set(troca.map((l) => l.chave)).size, 2);
  assert.deepEqual(lancamentosDoDestaque('d', { colaborador_id: 'a', pontos: 25 }, [{ colaborador_id: 'a', pontos: 10 }]).map((l) => l.pontos), [15]);
  assert.deepEqual(lancamentosDoDestaque('d', { colaborador_id: 'a', pontos: 4 }, [{ colaborador_id: 'a', pontos: 10 }]).map((l) => [l.tipo, l.pontos]), [['ESTORNO_DESTAQUE_DIA', -6]]);
});
