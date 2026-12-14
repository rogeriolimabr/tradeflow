// Guias de formação do campo (GuiaSemanaCampo / GuiaSlideCampo), mensagens do supervisor e indicações de treinamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { listaDeBloqueios, listaDeTextos, slideVisivelPara } from '../src/modulos/campo/guias-avisos.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: listas JSON de passos e bloqueios, visibilidade por função', () => {
  assert.deepEqual(listaDeTextos(''), []);
  assert.deepEqual(listaDeTextos('[" a ","","b"]'), ['a', 'b']);
  assert.equal(listaDeTextos('{"a":1}'), null);
  assert.equal(listaDeTextos('[1]'), null);
  assert.deepEqual(listaDeBloqueios('[{"msg":" Fora da janela ","tipo":"janela"}]'), [{ msg: 'Fora da janela', tipo: 'janela' }]);
  assert.equal(listaDeBloqueios('[{"tipo":"foto"}]'), null);
  assert.equal(slideVisivelPara([], 'PROMOTORA'), true);
  assert.equal(slideVisivelPara(['SUPERVISOR'], 'PROMOTORA'), false);
});

test('trava: semana do guia 1–4 com tema; uma por semana e função; só a gestão grava; desativa-se', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_semana_campo', { semana: 5, tema: 'X' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_semana_campo', { semana: 1, tema: ' ' })).status >= 400);
    const s = t.registros.criar(t.gestor1, 'guias_semana_campo', { semana: 1, tema: ' Check-in ', funcao_foco: 'PROMOTORA' });
    assert.equal(s.tema, 'Check-in'); assert.equal(s.ativo, true);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_semana_campo', { semana: 1, tema: 'Outro', funcao_foco: 'PROMOTORA' })).status >= 400);
    assert.ok(t.registros.criar(t.gestor1, 'guias_semana_campo', { semana: 1, tema: 'Outro', funcao_foco: 'SUPERVISOR' }).id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'guias_semana_campo', { semana: 2, tema: 'P' })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'guias_semana_campo', {}).itens?.length, 2);
    assert.equal(t.registros.atualizar(t.gestor1, 'guias_semana_campo', s.id, { ativo: false }).ativo, false);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'guias_semana_campo', s.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: slide do guia com título, funções válidas, passos e bloqueios limpos', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_slide_campo', { semana: 1, titulo: ' ' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_slide_campo', { semana: 1, titulo: 'A', funcoes: '["CHEFE"]' })).detalhes?.erros?.funcoes);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_slide_campo', { semana: 1, titulo: 'A', passos: 'não é json' })).detalhes?.erros?.passos);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'guias_slide_campo', { semana: 1, titulo: 'A', bloqueios: '[{"tipo":"x"}]' })).detalhes?.erros?.bloqueios);
    const s = t.registros.criar(t.gestor1, 'guias_slide_campo', { semana: 2, titulo: ' Fotos ', funcoes: '["PROMOTORA"]', passos: '[" 1 ","2"]', bloqueios: '[{"msg":"Sem foto","tipo":"foto"}]' });
    assert.equal(s.titulo, 'Fotos'); assert.equal(s.passos, '["1","2"]'); assert.equal(s.bloqueios, '[{"msg":"Sem foto","tipo":"foto"}]');
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'guias_slide_campo', { semana: 2, titulo: 'P' })).status >= 400);
    assert.equal(t.registros.listar(t.promotor1, 'guias_slide_campo', {}).itens?.length, 1);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'guias_slide_campo', s.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: mensagem do supervisor com remetente do servidor, só os dois a leem, destinatário marca lida uma vez', () => {
  const t = ambiente();
  try {
    const sup = { ...t.gestor1, id: 'u-s1', nome: 'Sup 1', email: 's1@x.ao' };
    const prom = { ...t.promotor1, email: 'p1@x.ao' };
    const outro = { ...t.promotor1, id: 'u-p2', nome: 'Promotor 2', email: 'p2@x.ao' };
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal' });
    assert.ok(erroDe(() => t.registros.criar(sup, 'mensagens_supervisor_campo', { acao_id: acao.id, texto: ' ' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(sup, 'mensagens_supervisor_campo', { acao_id: 'nada', texto: 'Olá' })).status >= 400);
    const m = t.registros.criar(sup, 'mensagens_supervisor_campo', { acao_id: acao.id, texto: ' Passe pela loja 3 ', para_user_id: 'u-p1', de_nome: 'Falso', de_user_id: 'x' });
    assert.equal(m.texto, 'Passe pela loja 3'); assert.equal(m.de_user_id, 'u-s1'); assert.equal(m.de_nome, 'Sup 1'); assert.equal(m.acao_nome, 'Natal'); assert.equal(m.lida_em, null);
    assert.equal(t.registros.listar(prom, 'mensagens_supervisor_campo', {}).itens?.length, 1);
    assert.equal(t.registros.listar(outro, 'mensagens_supervisor_campo', {}).itens?.length, 0);
    assert.ok(erroDe(() => t.registros.atualizar(sup, 'mensagens_supervisor_campo', m.id, { lida_em: '2020-01-01T00:00:00Z' })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(prom, 'mensagens_supervisor_campo', m.id, { texto: 'Outra' })).status >= 400);
    const lida = t.registros.atualizar(prom, 'mensagens_supervisor_campo', m.id, { lida_em: '2020-01-01T00:00:00Z' });
    assert.ok(lida.lida_em && !String(lida.lida_em).startsWith('2020'));
    assert.equal(t.registros.atualizar(prom, 'mensagens_supervisor_campo', m.id, {}).lida_em, lida.lida_em);
    assert.ok(erroDe(() => t.registros.arquivar(sup, 'mensagens_supervisor_campo', m.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: indicação de treinamento com e-mail válido, quem indicou do servidor, só quem recebe a marca vista uma vez', () => {
  const t = ambiente();
  try {
    const gestor = { ...t.gestor1, email: 'g1@x.ao' };
    const prom = { ...t.promotor1, email: 'p1@x.ao' };
    assert.ok(erroDe(() => t.registros.criar(gestor, 'indicacoes_treinamento_campo', { email: 'sem-arroba', treinamento_titulo: 'Cowbell' })).detalhes?.erros?.email);
    assert.ok(erroDe(() => t.registros.criar(gestor, 'indicacoes_treinamento_campo', { email: 'p1@x.ao', treinamento_titulo: ' ' })).detalhes?.erros?.treinamento_titulo);
    assert.ok(erroDe(() => t.registros.criar(prom, 'indicacoes_treinamento_campo', { email: 'p1@x.ao', treinamento_titulo: 'X' })).status >= 400);
    const i = t.registros.criar(gestor, 'indicacoes_treinamento_campo', { email: ' P1@X.ao ', treinamento_titulo: ' Cowbell ', indicado_por_nome: 'Falso', visto: true });
    assert.equal(i.email, 'p1@x.ao'); assert.equal(i.treinamento_titulo, 'Cowbell'); assert.equal(i.indicado_por_id, 'u-g1'); assert.equal(i.indicado_por_nome, 'Gestor 1'); assert.equal(i.visto, false);
    assert.equal(t.registros.listar(prom, 'indicacoes_treinamento_campo', {}).itens?.length, 1);
    assert.ok(erroDe(() => t.registros.atualizar(gestor, 'indicacoes_treinamento_campo', i.id, { visto: true })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(prom, 'indicacoes_treinamento_campo', i.id, { motivo: 'x' })).status >= 400);
    const v = t.registros.atualizar(prom, 'indicacoes_treinamento_campo', i.id, { visto: true, visto_em: '2020-01-01T00:00:00Z' });
    assert.equal(v.visto, true); assert.ok(v.visto_em && !String(v.visto_em).startsWith('2020'));
    assert.equal(t.registros.atualizar(prom, 'indicacoes_treinamento_campo', i.id, { visto: false }).visto, true);
  } finally { t.fechar(); }
});
