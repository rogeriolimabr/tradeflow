// Pedidos de material (SolicitacaoMaterial / gerirMateriaisCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroDecidirSolicitacao, errosSolicitacao } from '../src/modulos/campo/solicitacoes-material.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras: material, quantidade > 0 e transições só da supervisão', () => {
  assert.ok(errosSolicitacao({ material: ' ', quantidade: 1, motivo: null }).material_nome);
  assert.ok(errosSolicitacao({ material: 'Cartaz', quantidade: 0, motivo: null }).quantidade);
  assert.ok(errosSolicitacao({ material: 'Cartaz', quantidade: 2, motivo: 'x'.repeat(501) }).motivo);
  assert.deepEqual(errosSolicitacao({ material: 'Cartaz', quantidade: 2, motivo: null }), {});
  assert.equal(erroDecidirSolicitacao({ veEquipa: false, estado: 'PENDENTE', para: 'APROVADO' })?.status, 403);
  assert.equal(erroDecidirSolicitacao({ veEquipa: true, estado: 'PENDENTE', para: 'APROVADO' }), null);
  assert.equal(erroDecidirSolicitacao({ veEquipa: true, estado: 'PENDENTE', para: 'ATENDIDO' })?.status, 409);
  assert.equal(erroDecidirSolicitacao({ veEquipa: true, estado: 'APROVADO', para: 'ATENDIDO' }), null);
  assert.equal(erroDecidirSolicitacao({ veEquipa: true, estado: 'APROVADO', para: 'REJEITADO' })?.status, 409);
});

test('trava: nasce pendente com nomes do servidor, a promotora não decide, a supervisão aprova e atende', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const s = t.registros.criar(t.gestor1, 'solicitacoes_material', { acao_id: acao.id, colaborador_id: ana.id, material_nome: ' Cartaz ', quantidade: 3, status: 'ATENDIDO', acao_nome: 'X' });
    assert.equal(s.status, 'PENDENTE');
    assert.equal(s.acao_nome, 'Natal Kero');
    assert.equal(s.colaborador_nome, 'Ana');
    assert.equal(s.material_nome, 'Cartaz');
    assert.equal(s.unidade, 'un');
    assert.ok(s.data);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'solicitacoes_material', { acao_id: acao.id, colaborador_id: ana.id, material_nome: 'A', quantidade: 0 })).detalhes?.erros?.quantidade);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'solicitacoes_material', { acao_id: 'nao-existe', colaborador_id: ana.id, material_nome: 'A' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'solicitacoes_material', String(s.id), 'atender')).status >= 400);
    const ok = t.registros.executarAcao(t.gestor1, 'solicitacoes_material', String(s.id), 'aprovar') as { status?: string; decidido_por_nome?: string; decidido_em?: string };
    assert.equal(ok.status, 'APROVADO');
    assert.ok(ok.decidido_por_nome && ok.decidido_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'solicitacoes_material', String(s.id), 'rejeitar')).status >= 400);
    const fim = t.registros.executarAcao(t.gestor1, 'solicitacoes_material', String(s.id), 'atender') as { status?: string };
    assert.equal(fim.status, 'ATENDIDO');
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'solicitacoes_material', String(s.id))).status >= 400);
  } finally { t.fechar(); }
});
