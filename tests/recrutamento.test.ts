// Recrutamento (réplica de ProcessoRecrutamento/CandidatoWFCR do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { idadeEmAnos } from '../src/modulos/organizacao/recursos/recrutamento.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const NASC = '1995-03-10';

test('trava: processo com código do link gerado, único e fixo; vagas preenchidas só do servidor', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'processos_recrutamento', { titulo: 'Promotores 2027', vagas_disponiveis: 3, vagas_preenchidas: 2, link_externo_codigo: 'X' });
    assert.ok(p.link_externo_codigo && p.link_externo_codigo !== 'X'); assert.equal(p.vagas_preenchidas, 0); assert.equal(p.criado_por_nome, 'Gestor 1');
    const q = t.registros.atualizar(t.gestor1, 'processos_recrutamento', p.id, { link_externo_codigo: 'Y', vagas_preenchidas: 3, titulo: 'Outro' });
    assert.equal(q.link_externo_codigo, p.link_externo_codigo); assert.equal(q.vagas_preenchidas, 0);
  } finally { t.fechar(); }
});

test('trava: título obrigatório e prazo não pode ser antes do início', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'processos_recrutamento', {})).detalhes.erros.titulo);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'processos_recrutamento', { titulo: 'A', data_inicio: '2027-02-01', data_fim: '2027-01-01' })).detalhes.erros.data_fim);
  } finally { t.fechar(); }
});

test('trava: promotor e cliente não acedem a processos nem a candidaturas', () => {
  const t = ambiente();
  try {
    assert.ok([401, 403].includes(erroDe(() => t.registros.criar(t.promotor1, 'processos_recrutamento', { titulo: 'A' })).status));
    assert.ok([401, 403].includes(erroDe(() => t.registros.listar(t.promotor1, 'candidatos', {})).status));
  } finally { t.fechar(); }
});

test('trava: candidatura nasce NOVA com protocolo WFCR-AAAA-NNNNN e sem decisão', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.gestor1, 'candidatos', { email: 'a@b.ao', nome_completo: 'Ana', data_nascimento: NASC, status: 'APROVADO', protocolo: 'X', cadastro_concluido: true, pontuacao_total: 99, decidido_por: 'x' });
    assert.match(String(c.protocolo), /^WFCR-\d{4}-\d{5}$/); assert.equal(c.status, 'NOVO'); assert.equal(c.cadastro_concluido, false);
    assert.equal(c.pontuacao_total, null); assert.equal(c.decidido_por, null);
  } finally { t.fechar(); }
});

test('trava: e-mail obrigatório e idade mínima de 18 anos', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'candidatos', {})).detalhes.erros.email);
    const ano = new Date().getUTCFullYear() - 10;
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'candidatos', { email: 'a@b.ao', data_nascimento: `${ano}-01-01` })).detalhes.erros.data_nascimento);
    assert.equal(idadeEmAnos('2000-06-15', new Date('2018-06-14T00:00:00Z')), 17);
    assert.equal(idadeEmAnos('2000-06-15', new Date('2018-06-15T00:00:00Z')), 18);
  } finally { t.fechar(); }
});

test('trava: decidir exige cadastro concluído', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.gestor1, 'candidatos', { email: 'a@b.ao' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'APROVADO', justificacao_decisao: 'Boa candidata ao cargo' })).detalhes.erros.status);
  } finally { t.fechar(); }
});

test('trava: decisão exige justificação de 12 a 250 caracteres e carimba quem e quando', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.gestor1, 'candidatos', { email: 'a@b.ao' });
    // O cadastro só fica concluído pelo fluxo próprio (fora desta tarefa): o teste grava-o direto na base.
    t.store.substituir('candidatos', { ...t.store.obter('candidatos', c.id)!, cadastro_concluido: 1 });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'APROVADO', justificacao_decisao: 'curta' })).detalhes.erros.justificacao_decisao);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'APROVADO', justificacao_decisao: 'x'.repeat(251) })).status);
    const d = t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'APROVADO', justificacao_decisao: 'Experiência em retalho', decidido_por: 'falso' });
    assert.equal(d.status, 'APROVADO'); assert.equal(d.decidido_por, 'Gestor 1'); assert.ok(d.decidido_em);
  } finally { t.fechar(); }
});

test('trava: estado mudou entretanto recusa a decisão; contratar só aprovada; expirar pede motivo', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.gestor1, 'candidatos', { email: 'a@b.ao' });
    t.store.substituir('candidatos', { ...t.store.obter('candidatos', c.id)!, cadastro_concluido: 1 });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'DESCARTADO', justificacao_decisao: 'Não cumpre requisitos', estado_visto: 'EM_ANALISE' })).detalhes.erros.status);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'CONTRATADO' })).detalhes.erros.status);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'EXPIRADO' })).detalhes.erros.motivo_desativacao);
    const e = t.registros.atualizar(t.gestor1, 'candidatos', c.id, { status: 'EXPIRADO', motivo_desativacao: 'Sem resposta' });
    assert.ok(e.data_desativacao);
  } finally { t.fechar(); }
});
