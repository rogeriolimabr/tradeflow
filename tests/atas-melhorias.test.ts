// Ata diária de melhorias (réplica de AtaMelhoria/AssinaturaAta do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { corrigirQuiz } from '../src/modulos/organizacao/recursos/atas-melhorias.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(letras = ['A', 'B', 'C', 'D', 'A']) {
  const t = ambiente();
  const ata = t.registros.criar(t.admin, 'atas_melhorias', { empresa_id: t.emp1.id, data: '2026-12-08', titulo: 'Ata de hoje' });
  letras.forEach((l, i) => t.registros.criar(t.admin, 'ata_perguntas', { empresa_id: t.emp1.id, ata_id: ata.id, ordem: i + 1, enunciado: `P${i + 1}`, opcao_a: 'a', opcao_b: 'b', opcao_c: 'c', opcao_d: 'd', resposta_correta: l }));
  return { ...t, ata, assinar: (u: Parameters<typeof t.registros.criar>[0], respostas: string) => t.registros.criar(u, 'ata_assinaturas', { ata_id: ata.id, assinatura_url: 'arq:e1/ass.png', respostas }) };
}

test('trava: só o admin cria atas e perguntas; os outros leem a ata mas nunca as perguntas', () => {
  const t = cenario();
  try {
    assert.equal(erroDe(() => t.registros.criar(t.gestor1, 'atas_melhorias', { empresa_id: t.emp1.id, data: '2026-12-09', titulo: 'x' })).status, 403);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'ata_perguntas', { ata_id: t.ata.id })).status, 403);
    assert.equal(t.registros.listar(t.promotor1, 'atas_melhorias', {}).itens.length, 1);
    assert.equal(erroDe(() => t.registros.listar(t.promotor1, 'ata_perguntas', {})).status, 403);
  } finally { t.fechar(); }
});

test('trava: uma ata por dia e uma resposta certa que exista nas opções', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'atas_melhorias', { empresa_id: t.emp1.id, data: '2026-12-08', titulo: 'outra' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'ata_perguntas', { empresa_id: t.emp1.id, ata_id: t.ata.id, ordem: 9, enunciado: 'x', opcao_a: 'a', opcao_b: 'b', resposta_correta: 'C' })).detalhes.erros.resposta_correta);
    assert.ok(erroDe(() => t.registros.criar(t.admin, 'ata_perguntas', { empresa_id: t.emp1.id, ata_id: t.ata.id, ordem: 1, enunciado: 'x', opcao_a: 'a', opcao_b: 'b', resposta_correta: 'A' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: liberado com 3 acertos ou mais; o servidor corrige', () => {
  const t = cenario();
  try {
    const s = t.assinar(t.promotor1, 'A,B,C,A,B');
    assert.equal(s.quiz_acertos, 3); assert.equal(s.status, 'LIBERADO'); assert.equal(s.quiz_aprovado, true);
    assert.ok(s.data_liberacao);
    assert.equal(s.user_id, t.promotor1.id);
  } finally { t.fechar(); }
});

test('trava: com menos de 3 acertos fica reprovado e pode tentar de novo (tentativas + 1)', () => {
  const t = cenario();
  try {
    const s = t.assinar(t.promotor1, 'D,D,D,D,D');
    assert.equal(s.status, 'REPROVADO'); assert.equal(s.data_liberacao, null); assert.equal(s.tentativas, 1);
    const s2 = t.registros.atualizar(t.promotor1, 'ata_assinaturas', s.id, { respostas: 'A,B,C,D,A' });
    assert.equal(s2.status, 'LIBERADO'); assert.equal(s2.tentativas, 2); assert.equal(s2.data_assinatura, s.data_assinatura);
  } finally { t.fechar(); }
});

test('trava: todas as perguntas respondidas, com letras válidas', () => {
  const t = cenario();
  try {
    for (const r of ['A,B', 'A,B,C,D', 'A,B,C,D,X', '']) assert.ok(erroDe(() => t.assinar(t.promotor1, r)).detalhes.erros.respostas, r);
  } finally { t.fechar(); }
});

test('trava: liberado não assina outra vez; só a ata ativa aceita; ata sem perguntas recusa', () => {
  const t = cenario();
  try {
    const s = t.assinar(t.promotor1, 'A,B,C,D,A');
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'ata_assinaturas', s.id, { respostas: 'D,D,D,D,D' })).detalhes.erros.status);
    t.registros.atualizar(t.admin, 'atas_melhorias', t.ata.id, { status: 'EXPIRADA' });
    const p2 = { ...t.promotor1, id: 'u-p2', nome: 'Promotor 2' };
    assert.ok(erroDe(() => t.assinar(p2, 'A,B,C,D,A')).detalhes.erros.ata_id);
    const vazia = t.registros.criar(t.admin, 'atas_melhorias', { empresa_id: t.emp1.id, data: '2026-12-10', titulo: 'sem quiz' });
    assert.ok(erroDe(() => t.registros.criar(p2, 'ata_assinaturas', { ata_id: vazia.id, assinatura_url: 'arq:e1/a.png', respostas: 'A' })).detalhes.erros.respostas);
  } finally { t.fechar(); }
});

test('trava: assinatura exige a imagem; quem assina é o autenticado e o promotor só vê a sua', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'ata_assinaturas', { ata_id: t.ata.id, respostas: 'A,B,C,D,A' })).detalhes.erros.assinatura_url);
    const s = t.registros.criar(t.promotor1, 'ata_assinaturas', { ata_id: t.ata.id, assinatura_url: 'arq:e1/a.png', respostas: 'A,B,C,D,A', user_id: 'outro', user_nome: 'Outro' });
    assert.equal(s.user_id, t.promotor1.id); assert.equal(s.user_nome, 'Promotor 1');
    const p2 = { ...t.promotor1, id: 'u-p2', nome: 'Promotor 2' };
    t.registros.criar(p2, 'ata_assinaturas', { ata_id: t.ata.id, assinatura_url: 'arq:e1/a.png', respostas: 'D,D,D,D,D' });
    assert.equal(t.registros.listar(t.promotor1, 'ata_assinaturas', {}).itens.length, 1);
    assert.equal(t.registros.listar(t.gestor1, 'ata_assinaturas', {}).itens.length, 2);
    const cliente = { id: 'u-c1', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.equal(erroDe(() => t.registros.listar(cliente, 'ata_assinaturas', {})).status, 403);
  } finally { t.fechar(); }
});

test('regra pura: com 2 perguntas basta acertar as 2 (mínimo nunca acima do total)', () => {
  assert.deepEqual(corrigirQuiz(['A', 'B'], 'A,B'), { acertos: 2, total: 2, aprovado: true });
  assert.deepEqual(corrigirQuiz(['A', 'B'], 'A,C'), { acertos: 1, total: 2, aprovado: false });
});
