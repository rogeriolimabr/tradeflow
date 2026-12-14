// Tarefas do dia (TarefaDiariaCampo / gerirTarefasDiariasCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroConcluirTarefa, erroTextoTarefa, origemDaTarefa } from '../src/modulos/campo/tarefas-diarias.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: texto obrigatório, origem e concluir uma só vez', () => {
  assert.ok(erroTextoTarefa(' '));
  assert.ok(erroTextoTarefa('x'.repeat(501)));
  assert.equal(erroTextoTarefa('Montar expositor'), null);
  assert.equal(origemDaTarefa({ veEquipa: false, pedida: 'PEDIDO_DONO', paraOutraPessoa: false }), 'MANUAL');
  assert.equal(origemDaTarefa({ veEquipa: true, pedida: null, paraOutraPessoa: true }), 'ATRIBUIDA');
  assert.equal(origemDaTarefa({ veEquipa: true, pedida: null, paraOutraPessoa: false }), 'MANUAL');
  assert.equal(origemDaTarefa({ veEquipa: true, pedida: 'PEDIDO_DONO', paraOutraPessoa: true }), 'PEDIDO_DONO');
  assert.equal(erroConcluirTarefa('PENDENTE'), null);
  assert.equal(erroConcluirTarefa('FEITO')?.status, 409);
});

test('trava: a supervisão atribui, autor/estado vêm do servidor, concluir fixa a hora e só uma vez', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const k = t.registros.criar(t.gestor1, 'tarefas_diarias_campo', { colaborador_id: ana.id, tarefa: ' Montar expositor ', status: 'FEITO', criado_por_nome: 'X', colaborador_nome: 'Y' });
    assert.equal(k.tarefa, 'Montar expositor');
    assert.equal(k.status, 'PENDENTE');
    assert.equal(k.origem, 'ATRIBUIDA');
    assert.equal(k.colaborador_nome, 'Ana');
    assert.notEqual(k.criado_por_nome, 'X');
    assert.ok(k.data);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tarefas_diarias_campo', { colaborador_id: ana.id, tarefa: '' })).detalhes?.erros?.tarefa);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'tarefas_diarias_campo', { colaborador_id: 'nao-existe', tarefa: 'a' })).detalhes?.erros?.colaborador_id);
    const mudada = t.registros.atualizar(t.gestor1, 'tarefas_diarias_campo', String(k.id), { status: 'FEITO', origem: 'MANUAL', tarefa: 'Montar dois' });
    assert.equal(mudada.status, 'PENDENTE');
    assert.equal(mudada.origem, 'ATRIBUIDA');
    assert.equal(mudada.tarefa, 'Montar dois');
    const feita = t.registros.executarAcao(t.gestor1, 'tarefas_diarias_campo', String(k.id), 'concluir') as { status?: string; concluida_em?: string };
    assert.equal(feita.status, 'FEITO');
    assert.ok(feita.concluida_em);
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'tarefas_diarias_campo', String(k.id), 'concluir')).status >= 400, true);
  } finally { t.fechar(); }
});
