// Roteiro (réplica de Roteiro.jsx do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { cumprimentoDoDia, estadoDoDia, estadoDaLoja } from '../src/modulos/campo/roteiros.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p = r.criar(gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const sup = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
  return { ...t, r, p, loja, sup };
}

test('trava: estados do dia — folga vence; sem rota nunca tem percentagem', () => {
  assert.equal(estadoDoDia(true, 3), 'FOLGA');
  assert.equal(estadoDoDia(false, 0), 'SEM_ROTEIRO');
  assert.equal(estadoDoDia(false, 2), 'COM_ROTEIRO');
  assert.equal(estadoDaLoja(true), 'VISITADA');
  assert.equal(estadoDaLoja(false), 'NAO_VISITADA');
  assert.equal(cumprimentoDoDia(false, 0, 0).percentagem, null);
  assert.equal(cumprimentoDoDia(true, 2, 2).percentagem, null);
  assert.deepEqual(cumprimentoDoDia(false, 4, 1), { tipo: 'ROTA', previsto: 4, realizado: 1, percentagem: 25 });
  assert.equal(cumprimentoDoDia(false, 2, 5).percentagem, 100);
});

test('trava: colaborador inativo e loja inativa não entram no roteiro', () => {
  const t = cenario();
  try {
    const inativo = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR', status: 'INATIVO' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: inativo.id, loja_id: t.loja.id, dia_semana: 'SEG' })).detalhes?.erros?.colaborador_id);
    const gerente = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Gil', funcao: 'GERENTE' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: gerente.id, loja_id: t.loja.id, dia_semana: 'SEG' })).detalhes?.erros?.colaborador_id);
    const lojaInativa = t.r.criar(t.gestor1, 'lojas', { nome: 'Loja Parada', status: 'INATIVA' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: lojaInativa.id, dia_semana: 'SEG' })).detalhes?.erros?.loja_id);
    assert.ok(t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'SEG' }).id);
  } finally { t.fechar(); }
});

test('trava: a mesma loja não repete no mesmo dia do mesmo colaborador', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'TER' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'TER' })).status >= 400);
    assert.ok(t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'QUA' }).id);
  } finally { t.fechar(); }
});

test('trava: promotor e supervisor só consultam o roteiro; gestor monta', () => {
  const t = cenario();
  try {
    const dados = { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'SEX' };
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'roteiros', dados)).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.sup, 'roteiros', dados)).status >= 400);
    const feito = t.r.criar(t.gestor1, 'roteiros', dados);
    assert.ok(erroDe(() => t.r.atualizar(t.sup, 'roteiros', feito.id, { ordem: 2 })).status >= 400);
  } finally { t.fechar(); }
});
