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
