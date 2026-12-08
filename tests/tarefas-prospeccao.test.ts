// T62c — tarefas de prospeção e classificação de visitas (réplica de TarefasProspeccao/classificarVisitaOlive): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { crmTarefasProspeccao } from '../src/modulos/crm/recursos/tarefas-prospeccao.ts';
import { normalizarClassificacao, resumoPorVendedor } from '../src/modulos/crm/tarefas-prospeccao.ts';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;

let n = 0;
function prospeto(t: Amb, nome = 'Salão Bela') {
  return t.registros.criar(t.admin, 'crm_clientes', { nome, telefone: `92300${String(1000 + n++)}`, status: 'PROSPECT', empresa_id: t.emp1.id });
}
const tarefa = (t: Amb, quem: Amb['gestor1'], clienteId: string, extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
 
  t.registros.criar(quem, 'crm_tarefas_prospeccao', { cliente_id: clienteId, empresa_id: t.emp1.id, data: '2026-12-08', objetivo: 'Apresentar a gama', ...extra });

test('trava: o prospeto tem de existir e ser da empresa; nome e ambiente são do servidor', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => tarefa(t, t.gestor1, 'nao-existe')).status >= 400);
    const c = prospeto(t);
    const gestor2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.criar(gestor2, 'crm_tarefas_prospeccao', { cliente_id: c.id, empresa_id: t.emp2.id })).status >= 400);
    const a = tarefa(t, t.gestor1, c.id, { cliente_nome: 'Outro', is_teste: true });
    assert.equal(a.cliente_nome, 'Salão Bela'); assert.equal(Boolean(a.is_teste), false); assert.equal(a.status, 'PLANEADA');
  } finally { t.fechar(); }
});

test('trava: o vendedor é quem cria; só quem vê todas atribui a outro, e o outro tem de ser utilizador ativo da empresa', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const propria = tarefa(t, t.promotor1, c.id);
    assert.equal(propria.vendedor_user_id, 'u-p1'); assert.equal(propria.vendedor_nome, 'Promotor 1');
    assert.ok(erroDe(() => tarefa(t, t.promotor1, c.id, { vendedor_user_id: 'u-g1' })).detalhes?.erros.vendedor_user_id);
    const outro = t.registros.criar(t.admin, 'usuarios', { nome: 'Vend Dois', email: 'v2@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const atrib = tarefa(t, t.gestor1, c.id, { vendedor_user_id: outro.id });
    assert.equal(atrib.vendedor_nome, 'Vend Dois');
    assert.ok(erroDe(() => tarefa(t, t.gestor1, c.id, { vendedor_user_id: 'fantasma' })).detalhes?.erros.vendedor_user_id);
    const estranho = t.registros.criar(t.admin, 'usuarios', { nome: 'Fora', email: 'f@x.ao', papel: 'promotor', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => tarefa(t, t.gestor1, c.id, { vendedor_user_id: estranho.id })).detalhes?.erros.vendedor_user_id);
  } finally { t.fechar(); }
});

test('trava: quem não vê tudo só vê e altera as suas visitas; o prospeto da tarefa não muda', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const minha = tarefa(t, t.promotor1, c.id);
    const doGestor = tarefa(t, t.gestor1, c.id);
    assert.deepEqual(t.registros.listar(t.promotor1, 'crm_tarefas_prospeccao', {}).itens.map((r: { id: string }) => r.id), [minha.id]);
    assert.equal(t.registros.listar(t.gestor1, 'crm_tarefas_prospeccao', {}).itens.length, 2);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_tarefas_prospeccao', doGestor.id, { resultado: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_tarefas_prospeccao', minha.id, { vendedor_user_id: 'u-g1' })).detalhes?.erros.vendedor_user_id);
    const c2 = prospeto(t, 'Outro Salão');
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_tarefas_prospeccao', minha.id, { cliente_id: c2.id })).detalhes?.erros.cliente_id);
    const feita = t.registros.atualizar(t.promotor1, 'crm_tarefas_prospeccao', minha.id, { status: 'CONCLUIDA', resultado: 'Pediu amostras' });
    assert.equal(feita.status, 'CONCLUIDA'); assert.equal(feita.cliente_id, c.id);
  } finally { t.fechar(); }
});

test('trava: concluída sem resultado não bloqueia mas fica nas pendências', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const a = tarefa(t, t.gestor1, c.id, { status: 'CONCLUIDA' });
    assert.equal(a.status, 'CONCLUIDA');
    const sem = crmTarefasProspeccao.pendencias?.find((x) => x.chave === 'sem_resultado');
    assert.equal(sem?.teste(a), true);
    assert.equal(sem?.teste({ ...a, resultado: 'Pediu amostras' }), false);
  } finally { t.fechar(); }
});

test('trava: a classificação é única por visita, normalizada e com autor do servidor; reclassificar substitui', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const v = tarefa(t, t.promotor1, c.id);
    const acoes = JSON.stringify([{ area: 'vendas', acao: 'Levar amostras' }, { area: 'rh', acao: 'inválida' }, { area: 'gestao', acao: 'x'.repeat(400) }]);
    const k = t.registros.criar(t.promotor1, 'crm_classificacoes_visita', { tarefa_id: v.id, empresa_id: t.emp1.id, categoria: 'POSITIVO', score: 150, resumo: 'Bom', acoes_json: acoes, classificada_por: 'x', cliente_nome: 'x' });
    assert.equal(k.score, 100); assert.equal(k.classificada_por, 'u-p1'); assert.equal(k.cliente_nome, 'Salão Bela'); assert.equal(k.vendedor_user_id, 'u-p1');
    const lista = JSON.parse(String(k.acoes_json)) as { area: string; acao: string }[];
    assert.equal(lista.length, 2); assert.equal(lista[1]!.acao.length, 300);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'crm_classificacoes_visita', { tarefa_id: v.id, empresa_id: t.emp1.id })).status >= 400);
    const re = t.registros.atualizar(t.promotor1, 'crm_classificacoes_visita', k.id, { categoria: 'NEGATIVO', score: 20 });
    assert.equal(re.categoria, 'NEGATIVO'); assert.equal(re.score, 20);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_classificacoes_visita', k.id, { tarefa_id: 'outra' })).detalhes?.erros.tarefa_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'crm_classificacoes_visita', { tarefa_id: v.id, empresa_id: t.emp1.id, acoes_json: '{' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'crm_classificacoes_visita', k.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só se classifica a visita da própria carteira (a gestão classifica qualquer uma da empresa)', () => {
  const t = ambiente();
  try {
    const c = prospeto(t);
    const doGestor = tarefa(t, t.gestor1, c.id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'crm_classificacoes_visita', { tarefa_id: doGestor.id, empresa_id: t.emp1.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'crm_classificacoes_visita', { tarefa_id: 'nao-existe', empresa_id: t.emp1.id })).status >= 400);
    const k = t.registros.criar(t.gestor1, 'crm_classificacoes_visita', { tarefa_id: doGestor.id, empresa_id: t.emp1.id });
    assert.equal(k.categoria, 'NEUTRO');
    const gestor2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.criar(gestor2, 'crm_classificacoes_visita', { tarefa_id: doGestor.id, empresa_id: t.emp2.id })).status >= 400);
  } finally { t.fechar(); }
});

test('regra pura: categoria inválida vira NEUTRO, score 0/inválido vira 50, limite de 100, resumo ≤ 1000, ≤ 8 ações', () => {
  const r = normalizarClassificacao({ categoria: 'ÓTIMO', score: 'abc', resumo: 'r'.repeat(1200), acoes: Array.from({ length: 12 }, () => ({ area: 'vendas', acao: 'a' })) });
  assert.equal(r.categoria, 'NEUTRO'); assert.equal(r.score, 50); assert.equal(r.resumo.length, 1000); assert.equal(r.acoes.length, 8);
  assert.equal(normalizarClassificacao({ score: 0 }).score, 50);
  assert.equal(normalizarClassificacao({ score: -5 }).score, 0);
  assert.equal(normalizarClassificacao({ categoria: 'SEM_INTERESSE', score: 999, acoes: 'x' }).acoes.length, 0);
});

test('regra pura: resumo por vendedor conta pendentes, concluídas, classificadas e score médio arredondado', () => {
  const tarefas = [
    { id: 'a', vendedor_user_id: 'u1', status: 'PLANEADA' }, { id: 'b', vendedor_user_id: 'u1', status: 'CONCLUIDA' },
    { id: 'c', vendedor_user_id: 'u1', status: 'CONCLUIDA' }, { id: 'd', vendedor_user_id: null, status: 'CANCELADA' },
  ];
  const r = resumoPorVendedor(tarefas, [{ tarefa_id: 'b', score: 80 }, { tarefa_id: 'c', score: 75 }], { u1: 'Ana' });
  const u1 = r.find((x) => x.user_id === 'u1');
  assert.deepEqual([u1?.nome, u1?.total, u1?.pendentes, u1?.concluidas, u1?.classificadas, u1?.scoreMedio], ['Ana', 3, 1, 2, 2, 78]);
  const sem = r.find((x) => x.user_id === '(sem)');
  assert.deepEqual([sem?.total, sem?.scoreMedio], [1, null]);
});
