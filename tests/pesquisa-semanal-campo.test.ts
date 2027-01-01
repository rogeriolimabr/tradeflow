// Pesquisa semanal (PesquisaSemanalCampo, PerguntaPesquisaSemanal) do Base44: uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { diaDaSemana, perguntasDoDia, conjuntoPorFuncao, errosPergunta, errosPesquisa, avaliarResposta, perguntasDoConjunto } from '../src/modulos/campo/pesquisa-semanal.ts';

type ErroApi = { status: number; message?: string; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: conjunto por função, blocos obrigatórios, opções e pontos', () => {
  assert.equal(conjuntoPorFuncao('promotor'), 'CAMPO');
  assert.equal(conjuntoPorFuncao('REPOSITOR'), 'CAMPO');
  assert.equal(conjuntoPorFuncao('SUPERVISOR'), 'SUPERVISOR');
  assert.equal(conjuntoPorFuncao('GERENTE'), 'ESCRITORIO_GESTAO');
  assert.equal(conjuntoPorFuncao('MOTORISTA'), null);
  assert.equal(conjuntoPorFuncao(''), null);
  assert.ok(errosPergunta({ enunciado: ' ', bloco: 7, tipoResposta: 'OPCAO', opcoes: ['só uma'] }).bloco);
  assert.ok(errosPergunta({ enunciado: 'x?', bloco: 1, tipoResposta: 'OPCAO', opcoes: ['a'] }).opcoes);
  assert.ok(errosPergunta({ enunciado: 'x?', bloco: 1, tipoResposta: 'TEXTO', opcoes: ['a', 'b'] }).opcoes);
  assert.deepEqual(errosPergunta({ enunciado: 'x?', bloco: 6, tipoResposta: 'OPCAO', opcoes: ['a', 'b'] }), {});
  assert.ok(errosPesquisa({ semana: '2026-W50', titulo: 'T', inicio: '2026-12-10', fim: '2026-12-01', pontos: 2 }).data_fim);
  assert.ok(errosPesquisa({ semana: '', titulo: '', inicio: null, fim: null, pontos: -1 }).pontos_por_acerto);
  const ps = [
    { id: 'a', bloco: 1, opcoes: [], tipoResposta: 'TEXTO' }, { id: 'b', bloco: 3, opcoes: [], tipoResposta: 'TEXTO' },
    { id: 'c', bloco: 6, opcoes: ['Kero', 'Shoprite'], tipoResposta: 'OPCAO' },
  ];
  assert.equal(avaliarResposta([], {}, 2).erro?.status, 400);
  assert.match(avaliarResposta(ps, { a: 'correu bem', b: 'visitei' }, 2).erro?.mensagem ?? '', /Amanhã/);
  assert.match(avaliarResposta(ps, { a: 'ok', c: 'Kero' }, 2).erro?.mensagem ?? '', /obrigatório/); // «ok» tem menos de 3 letras
  assert.ok(avaliarResposta(ps, { a: 'correu bem', c: 'Outra' }, 2).erro);
  const ok = avaliarResposta(ps, { a: 'correu bem', c: 'Kero' }, 2);
  assert.equal(ok.erro, null);
  assert.equal(ok.respondidas, 2); assert.equal(ok.total, 3); assert.equal(ok.aproveitamento, 67); assert.equal(ok.pontos, 4);
  const todas = [{ funcao_alvo: 'CAMPO' }, { funcao_alvo: 'SUPERVISOR' }, { funcao_alvo: 'CAMPO', tema: 'TRADEFLOW' }, { funcao_alvo: 'CAMPO', versao_pergunta: 'anterior' }];
  assert.equal(perguntasDoConjunto(todas, 'CAMPO').length, 2);
});

test('trava: pesquisa única por semana, semana fixa, só a gestão escreve e não se arquiva', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W50', titulo: 'Reflexão da semana' });
    assert.equal(p.pontos_por_acerto, 2);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W50', titulo: 'Outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W51', titulo: 'X', data_inicio: '2026-12-10', data_fim: '2026-12-01' })).detalhes?.erros?.data_fim);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'pesquisas_semanais_campo', String(p.id), { semana: '2026-W51' })).detalhes?.erros?.semana);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'pesquisas_semanais_campo', { semana: '2026-W52', titulo: 'X' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pesquisas_semanais_campo', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pergunta herda a semana, opções só em OPCAO, pesquisa fixa, não se arquiva', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W50', titulo: 'Reflexão' });
    const q = t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: '  O que correu bem?  ', funcao_alvo: 'CAMPO', bloco: 1, semana: 'X' });
    assert.equal(q.semana, '2026-W50');
    assert.equal(q.enunciado, 'O que correu bem?');
    assert.equal(q.tipo_resposta, 'TEXTO');
    const o = t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'Qual loja amanhã?', funcao_alvo: 'CAMPO', bloco: 6, tipo_resposta: 'OPCAO', opcoes: '["Kero","Shoprite"]' });
    assert.equal(o.opcoes, '["Kero","Shoprite"]');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'X?', funcao_alvo: 'CAMPO', tipo_resposta: 'OPCAO', opcoes: '["só uma"]' })).detalhes?.erros?.opcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'X?', funcao_alvo: 'CAMPO', opcoes: 'não é json' })).detalhes?.erros?.opcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: 'nao-existe', enunciado: 'X?', funcao_alvo: 'CAMPO' })).detalhes?.erros?.pesquisa_id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'X?', funcao_alvo: 'CAMPO', bloco: 9 })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'perguntas_pesquisa_semanal', String(q.id), { pesquisa_id: 'outra' })).detalhes?.erros?.pesquisa_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'X?', funcao_alvo: 'CAMPO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'perguntas_pesquisa_semanal', String(q.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: resposta pelo conjunto da função, blocos obrigatórios, uma por pessoa, imutável', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W50', titulo: 'Reflexão', pontos_por_acerto: 3 });
    const mk = (enunciado: string, bloco: number, extra: Record<string, string> = {}) => t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado, funcao_alvo: 'CAMPO', bloco, ...extra });
    const q1 = mk('O que correu bem?', 1); const q3 = mk('Que lojas visitaste?', 3); const q6 = mk('Qual loja amanhã?', 6, { tipo_resposta: 'OPCAO', opcoes: '["Kero","Shoprite"]' });
    t.registros.criar(t.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: p.id, enunciado: 'Pergunta só da supervisão?', funcao_alvo: 'SUPERVISOR', bloco: 1 });
    const ficha = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const user = { ...t.promotor1, colaborador_id: ficha.id };
    const resp = (o: Record<string, string>) => ({ pesquisa_id: p.id, respostas_json: JSON.stringify(o) });
    assert.match(String(erroDe(() => t.registros.criar(user, 'respostas_pesquisa_semanal', resp({ [String(q1.id)]: 'correu bem', [String(q3.id)]: 'Kero' }))).message), /Amanhã/);
    assert.ok(erroDe(() => t.registros.criar(user, 'respostas_pesquisa_semanal', resp({ [String(q1.id)]: 'correu bem', [String(q6.id)]: 'Outra loja' }))).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(user, 'respostas_pesquisa_semanal', { pesquisa_id: p.id, respostas_json: 'x' })).detalhes?.erros?.respostas_json);
    const r = t.registros.criar(user, 'respostas_pesquisa_semanal', { ...resp({ [String(q1.id)]: 'correu bem', [String(q6.id)]: 'Kero' }), pontos_ganhos: 99, funcao_alvo: 'SUPERVISOR' });
    assert.equal(r.funcao_alvo, 'CAMPO');
    assert.equal(r.acertos, 2); assert.equal(r.total, 3); assert.equal(r.aproveitamento, 67); assert.equal(r.pontos_ganhos, 6); // blocos 1 e 6 × 3 pontos
    assert.equal(r.colaborador_nome, 'Ana'); assert.ok(r.data);
    const ev = t.store.todos('eventos_performance_campo').filter((e) => e.colaborador_id === ficha.id && e.tipo === 'PESQUISA_SEMANAL');
    assert.equal(ev.length, 1); assert.equal(ev[0]?.pontos, 6); assert.equal(ev[0]?.origem_id, r.id);
    assert.ok(erroDe(() => t.registros.criar(user, 'respostas_pesquisa_semanal', resp({ [String(q1.id)]: 'outra vez', [String(q6.id)]: 'Kero' }))).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(user, 'respostas_pesquisa_semanal', String(r.id), { respostas_json: '{}' })).status >= 400);
    const mot = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'MOTORISTA' });
    assert.equal(erroDe(() => t.registros.criar({ ...t.promotor1, id: 'u-m', colaborador_id: mot.id }, 'respostas_pesquisa_semanal', resp({ [String(q1.id)]: 'correu bem' }))).status, 403);
  } finally { t.fechar(); }
});

test('regras puras: plano de ação, banco de perguntas e pesquisa do consumidor', async () => {
  const { errosPlano, errosBanco, errosConsumidor } = await import('../src/modulos/campo/pesquisa-extra.ts');
  assert.ok(errosPlano({ titulo: ' ', responsavelEmail: null }).titulo);
  assert.ok(errosPlano({ titulo: 'x'.repeat(201), responsavelEmail: null }).titulo);
  assert.ok(errosPlano({ titulo: 'Ok', responsavelEmail: 'sem-arroba' }).responsavel_email);
  assert.deepEqual(errosPlano({ titulo: 'Ok', responsavelEmail: 'a@b.ao' }), {});
  assert.ok(errosBanco({ enunciado: 'x?', bloco: 1, tipoResposta: 'TEXTO', opcoes: [], diaSemana: 8 }).dia_semana);
  assert.deepEqual(errosBanco({ enunciado: 'x?', bloco: 1, tipoResposta: 'TEXTO', opcoes: [], diaSemana: 0 }), {});
  const p = [{ id: 'a' }, { id: 'b' }];
  assert.equal(errosConsumidor({ nome: 'Rosa', perguntas: [], respostas: [], idade: null })?.campo, 'perguntas_json');
  const onze = Array.from({ length: 11 }, (_, i) => ({ id: `q${i}`, resposta: 'x' }));
  assert.equal(errosConsumidor({ nome: 'Rosa', perguntas: onze, respostas: onze, idade: null })?.campo, 'perguntas_json');
  assert.equal(errosConsumidor({ nome: 'Rosa', perguntas: p, respostas: onze, idade: null })?.campo, 'respostas_json');
  assert.equal(errosConsumidor({ nome: ' ', perguntas: p, respostas: [{ id: 'a', resposta: 'x' }], idade: null })?.campo, 'consumidor_nome');
  assert.match(errosConsumidor({ nome: 'Rosa', perguntas: p, respostas: [{ id: 'a', resposta: 'sim' }, { id: 'b', resposta: ' ' }], idade: null })?.mensagem ?? '', /1 pergunta/);
  assert.equal(errosConsumidor({ nome: 'Rosa', perguntas: p, respostas: [{ id: '', resposta: 'sim' }, { id: '', resposta: 'não' }], idade: 130 })?.campo, 'consumidor_idade');
  assert.equal(errosConsumidor({ nome: 'Rosa', perguntas: p, respostas: [{ id: '', resposta: 'sim' }, { id: '', resposta: 'não' }], idade: 30 }), null);
});

test('trava: plano de ação só da gestão, origem fixa e título obrigatório', () => {
  const u = ambiente();
  try {
    assert.ok(erroDe(() => u.registros.criar(u.gestor1, 'planos_acao_pesquisa', { titulo: ' ' })).detalhes?.erros?.titulo);
    assert.ok(erroDe(() => u.registros.criar(u.gestor1, 'planos_acao_pesquisa', { titulo: 'Reforçar formação', responsavel_email: 'x' })).detalhes?.erros?.responsavel_email);
    assert.ok(erroDe(() => u.registros.criar(u.gestor1, 'planos_acao_pesquisa', { titulo: 'Reforçar formação', origem_resposta_id: 'nao-existe' })).detalhes?.erros?.origem_resposta_id);
    const ps = u.registros.criar(u.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W50', titulo: 'Reflexão' });
    const q1 = u.registros.criar(u.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: ps.id, enunciado: 'O que correu bem?', funcao_alvo: 'CAMPO', bloco: 1 });
    const q6 = u.registros.criar(u.gestor1, 'perguntas_pesquisa_semanal', { pesquisa_id: ps.id, enunciado: 'Qual loja amanhã?', funcao_alvo: 'CAMPO', bloco: 6, tipo_resposta: 'OPCAO', opcoes: '["Kero","Shoprite"]' });
    const ficha = u.registros.criar(u.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const resp = u.registros.criar({ ...u.promotor1, colaborador_id: ficha.id }, 'respostas_pesquisa_semanal', { pesquisa_id: ps.id, respostas_json: JSON.stringify({ [String(q1.id)]: 'correu bem', [String(q6.id)]: 'Kero' }) });
    const doResp = u.registros.criar(u.gestor1, 'planos_acao_pesquisa', { titulo: 'Seguir a Ana', origem_resposta_id: resp.id, origem_nome: 'Fraude', semana: '' });
    assert.equal(doResp.origem_nome, 'Ana'); assert.equal(doResp.semana, '2026-W50');
    assert.ok(erroDe(() => u.registros.atualizar(u.gestor1, 'planos_acao_pesquisa', String(doResp.id), { origem_resposta_id: null })).detalhes?.erros?.origem_resposta_id);
    const pl = u.registros.criar(u.gestor1, 'planos_acao_pesquisa', { titulo: 'Reforçar formação', prioridade: 'ALTA' });
    assert.equal(pl.status, 'ABERTO');
    assert.equal(u.registros.atualizar(u.gestor1, 'planos_acao_pesquisa', String(pl.id), { status: 'CONCLUIDO' }).status, 'CONCLUIDO');
    assert.ok(erroDe(() => u.registros.criar(u.promotor1, 'planos_acao_pesquisa', { titulo: 'X' })).status >= 400);
    assert.ok(erroDe(() => u.registros.arquivar(u.gestor1, 'planos_acao_pesquisa', String(pl.id))).status >= 400);
  } finally { u.fechar(); }
});

test('trava: banco de perguntas (função CONSUMIDOR, opções, dia da rotação) só da gestão', () => {
  const t = ambiente();
  try {
    const b = t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: ' Gostou do produto? ', funcao_alvo: 'CONSUMIDOR', tipo_resposta: 'OPCAO', opcoes: '["Sim","Não"]', dia_semana: 3 });
    assert.equal(b.enunciado, 'Gostou do produto?'); assert.equal(b.ativo, true);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: 'X?', funcao_alvo: 'CONSUMIDOR', tipo_resposta: 'OPCAO', opcoes: '["só uma"]' })).detalhes?.erros?.opcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: 'X?', funcao_alvo: 'CAMPO', opcoes: 'x' })).detalhes?.erros?.opcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: 'X?', funcao_alvo: 'CAMPO', dia_semana: 9 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: 'X?', funcao_alvo: 'OUTRA' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'banco_perguntas_pesquisa', { enunciado: 'X?', funcao_alvo: 'CAMPO' })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'banco_perguntas_pesquisa', String(b.id), { ativo: false }).ativo, false);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'banco_perguntas_pesquisa', String(b.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: pesquisa do consumidor — nome, respostas completas, ação existente, imutável', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Degustação Kero' });
    const ficha = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const user = { ...t.promotor1, colaborador_id: ficha.id };
    const base = { acao_id: acao.id, consumidor_nome: 'Rosa', perguntas_json: '[{"id":"a","enunciado":"Gostou?"},{"id":"b","enunciado":"Compra?"}]', respostas_json: '[{"id":"a","resposta":"Sim"},{"id":"b","resposta":"Talvez"}]' };
    assert.ok(erroDe(() => t.registros.criar(user, 'pesquisas_consumidor', { ...base, acao_id: 'nao-existe' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.criar(user, 'pesquisas_consumidor', { ...base, consumidor_nome: ' ' })).detalhes?.erros?.consumidor_nome);
    assert.ok(erroDe(() => t.registros.criar(user, 'pesquisas_consumidor', { ...base, respostas_json: '[{"id":"a","resposta":"Sim"}]' })).detalhes?.erros?.respostas_json);
    assert.ok(erroDe(() => t.registros.criar(user, 'pesquisas_consumidor', { ...base, perguntas_json: 'x' })).detalhes?.erros?.perguntas_json);
    assert.ok(erroDe(() => t.registros.criar(user, 'pesquisas_consumidor', { ...base, consumidor_idade: 200 })).status >= 400);
    const r = t.registros.criar(user, 'pesquisas_consumidor', { ...base, consumidor_idade: 31, colaborador_nome: 'Fraude', data: '2020-01-01' });
    assert.equal(r.acao_nome, 'Degustação Kero'); assert.equal(r.colaborador_nome, 'Ana'); assert.notEqual(r.data, '2020-01-01');
    assert.ok(erroDe(() => t.registros.atualizar(user, 'pesquisas_consumidor', String(r.id), { observacoes: 'x' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pesquisas_consumidor', String(r.id))).status >= 400);
  } finally { t.fechar(); }
});

test('semear: copia do banco as perguntas do dia (TRADEFLOW sempre, rotação só no dia), uma só vez', () => {
  const banco = [
    { enunciado: 'a', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', ordem: 2 }, { enunciado: 'b', tema: 'VENDAS', funcao_alvo: 'CAMPO', dia_semana: 3, bloco: 2 },
    { enunciado: 'c', tema: 'VENDAS', funcao_alvo: 'CAMPO', dia_semana: 4 }, { enunciado: 'd', tema: 'X', funcao_alvo: 'CONSUMIDOR', dia_semana: 3 },
    { enunciado: 'e', tema: 'TRADEFLOW', funcao_alvo: 'SUPERVISOR', ativo: false }, { enunciado: 'f', tema: 'VENDAS', funcao_alvo: 'CAMPO', dia_semana: 3, bloco: 1 },
  ];
  assert.deepEqual(perguntasDoDia(banco, 3).map((q) => q.enunciado), ['a', 'f', 'b']);
  const extra = [...banco, { enunciado: 'g', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', versao_pergunta: 'antiga' }, { enunciado: 'h', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', acao_id: 'x' }];
  assert.deepEqual(perguntasDoDia(extra, 3).map((q) => q.enunciado), ['a', 'f', 'b']); // versão antiga e pergunta de uma ação ficam de fora
  assert.equal(diaDaSemana('2027-01-03'), 7);
  assert.equal(diaDaSemana('2027-01-04'), 1);
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'pesquisas_semanais_campo', { semana: '2026-W51', titulo: 'Reflexão' });
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'pesquisas_semanais_campo', p.id, 'semear')).status, 422);
    t.registros.criar(t.gestor1, 'banco_perguntas_pesquisa', { enunciado: 'Como está o Tradeflow?', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', bloco: 1 });
    t.registros.executarAcao(t.gestor1, 'pesquisas_semanais_campo', p.id, 'semear');
    const criadas = t.store.todos('perguntas_pesquisa_semanal').filter((r) => r.pesquisa_id === p.id);
    assert.equal(criadas.length, 1);
    assert.equal(criadas[0]?.semana, '2026-W51');
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'pesquisas_semanais_campo', p.id, 'semear')).status, 409);
  } finally { t.fechar(); }
});

test('semear: o admin (sem empresa própria) semeia com o banco da empresa da pesquisa', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.admin, 'pesquisas_semanais_campo', { empresa_id: t.emp1.id, semana: '2026-W52', titulo: 'Reflexão' });
    t.registros.criar(t.admin, 'banco_perguntas_pesquisa', { empresa_id: t.emp1.id, enunciado: 'Como está o Tradeflow?', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', bloco: 1 });
    t.registros.criar(t.admin, 'banco_perguntas_pesquisa', { empresa_id: t.emp2.id, enunciado: 'Pergunta de outra empresa', tema: 'TRADEFLOW', funcao_alvo: 'CAMPO', bloco: 1 });
    t.registros.executarAcao(t.admin, 'pesquisas_semanais_campo', p.id, 'semear');
    const criadas = t.store.todos('perguntas_pesquisa_semanal').filter((r) => r.pesquisa_id === p.id);
    assert.equal(criadas.length, 1); // a pergunta do banco de outra empresa não é copiada (#575)
    assert.equal(criadas[0]?.enunciado, 'Como está o Tradeflow?');
    assert.equal(criadas[0]?.empresa_id, t.emp1.id);
  } finally { t.fechar(); }
});
