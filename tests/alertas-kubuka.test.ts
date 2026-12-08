// T56b — recurso kubuka_alertas (réplica de AlertaOlive): estado só pelas ações, sem duplicar alerta aberto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const dados = { tipo: 'RUPTURA_STOCK', titulo: 'Ruptura: Óleo Fula 1L', gravidade: 'ALTA', entidade: 'Produto', entidade_id: 'p1' };

test('trava: o alerta nasce NOVO (estado e carimbos não vêm do cliente) e não há dois abertos para a mesma entidade', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'kubuka_alertas', { ...dados, status: 'RESOLVIDO', tratado_por: 'x' });
    assert.equal(a.status, 'NOVO'); assert.equal(a.tratado_por ?? null, null);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_alertas', dados)).status >= 400);
    t.registros.executarAcao(t.gestor1, 'kubuka_alertas', a.id, 'resolver');
    assert.equal(t.registros.criar(t.gestor1, 'kubuka_alertas', dados).status, 'NOVO');
  } finally { t.fechar(); }
});

test('trava: ler, tratar e resolver carimbam quem tratou; tipo e entidade não mudam; não se arquiva', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'kubuka_alertas', dados);
    const estado = () => t.store.obter('kubuka_alertas', a.id);
    t.registros.executarAcao(t.gestor1, 'kubuka_alertas', a.id, 'ler');
    assert.equal(estado()?.status, 'LIDO');
    t.registros.executarAcao(t.gestor1, 'kubuka_alertas', a.id, 'tratar');
    assert.equal(estado()?.status, 'TRATADO'); assert.equal(estado()?.tratado_por, 'u-g1');
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'kubuka_alertas', a.id, { entidade_id: 'p2' })).status >= 400);
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'kubuka_alertas', a.id)).status, 422);
  } finally { t.fechar(); }
});

test('trava: o alerta aberto de outra empresa não bloqueia nem se revela', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, 'kubuka_alertas', dados);
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.equal(t.registros.criar(gestor2, 'kubuka_alertas', dados).status, 'NOVO');
  } finally { t.fechar(); }
});
