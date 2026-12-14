// Reconhecimento entre colegas (ReconhecimentoPeer): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { errosReconhecimento, erroLimiteReconhecimento, LIMITE_RECONHECIMENTOS_DIA } from '../src/modulos/campo/reconhecimento-peer.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: campos obrigatórios, não a si próprio, limite diário e repetição', () => {
  assert.deepEqual(errosReconhecimento({ deId: 'a', paraId: 'b', seloCodigo: 'EQUIPA', motivo: 'Ajudou' }), {});
  assert.ok(errosReconhecimento({ deId: 'a', paraId: 'a', seloCodigo: 'EQUIPA', motivo: 'x' }).para_colaborador_id);
  assert.ok(errosReconhecimento({ deId: 'a', paraId: '', seloCodigo: '', motivo: ' ' }).selo_codigo);
  assert.ok(errosReconhecimento({ deId: 'a', paraId: 'b', seloCodigo: 'X', motivo: ' ' }).motivo);
  assert.equal(erroLimiteReconhecimento([], { para: 'b', selo: 'X' }), null);
  assert.ok(erroLimiteReconhecimento([{ para: 'b', selo: 'X' }], { para: 'b', selo: 'X' }));
  assert.equal(erroLimiteReconhecimento([{ para: 'b', selo: 'X' }], { para: 'b', selo: 'Y' }), null);
  const cheio = Array.from({ length: LIMITE_RECONHECIMENTOS_DIA }, (_, i) => ({ para: `p${i}`, selo: 'X' }));
  assert.ok(erroLimiteReconhecimento(cheio, { para: 'novo', selo: 'Z' }));
});

test('trava: quem dá é a ficha de quem está ligado, nomes e dia do servidor, máximo 5 por dia, imutável', () => {
  const t = ambiente();
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana' });
    const outros = ['Bia', 'Cris', 'Dina', 'Eva', 'Fina'].map((nome) => t.registros.criar(t.gestor1, 'colaboradores', { nome }));
    const eu = { ...t.promotor1, colaborador_id: String(ana.id) };
    const r = t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: outros[0]!.id, selo_codigo: 'EQUIPA', motivo: ' Ajudou na loja ', de_colaborador_id: 'falso', de_nome: 'Falso' });
    assert.equal(r.de_colaborador_id, ana.id);
    assert.equal(r.de_nome, 'Ana');
    assert.equal(r.para_nome, 'Bia');
    assert.equal(r.motivo, 'Ajudou na loja');
    assert.ok(r.dia && r.data_hora);
    assert.ok(erroDe(() => t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: outros[0]!.id, selo_codigo: 'EQUIPA', motivo: 'Outra vez' })).detalhes?.erros?.para_colaborador_id);
    assert.ok(erroDe(() => t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: ana.id, selo_codigo: 'EQUIPA', motivo: 'Eu' })).detalhes?.erros?.para_colaborador_id);
    assert.ok(erroDe(() => t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: 'nao-existe', selo_codigo: 'EQUIPA', motivo: 'x' })).detalhes?.erros?.para_colaborador_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'reconhecimentos_peer', { para_colaborador_id: outros[1]!.id, selo_codigo: 'EQUIPA', motivo: 'x' })).detalhes?.erros?.para_colaborador_id);
    for (const o of outros.slice(1)) t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: o.id, selo_codigo: 'EQUIPA', motivo: 'Bom trabalho' });
    assert.ok(erroDe(() => t.registros.criar(eu, 'reconhecimentos_peer', { para_colaborador_id: outros[0]!.id, selo_codigo: 'OUTRO', motivo: 'Sexto' })).detalhes?.erros?.para_colaborador_id);
    assert.ok(erroDe(() => t.registros.atualizar(eu, 'reconhecimentos_peer', String(r.id), { motivo: 'Mudei' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'reconhecimentos_peer', String(r.id))).status >= 400);
  } finally { t.fechar(); }
});
