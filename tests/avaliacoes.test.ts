// Avaliações de supervisores e semanais (réplica de AvaliacaoSupervisor / AvaliacaoSemanalOperacional): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { semanaAnterior, notaFinalSupervisor, classificacaoSupervisor, pontuarSemana, classificacaoSemanal } from '../src/modulos/organizacao/recursos/avaliacoes.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

const crit = (notas: Array<number | null>) => JSON.stringify(notas.map((n, i) => ({ id: `c${i}`, nome: `Critério ${i}`, peso: 20, nota: n })));
const semanais = (nota: number | 'NA', omitir: string[] = []) => JSON.stringify(['cumprimento', 'qualidade', 'evidencias', 'orientacao', 'aprendizagem', 'melhoria'].filter((i) => !omitir.includes(i)).map((id) => ({ id, nota })));
const TEXTO = { orientacao: 'Reforçar a reposição da frente da loja.', plano_acao: 'Visita de acompanhamento na próxima semana.' };

function equipa(t: ReturnType<typeof ambiente>) {
  const sup = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Sup Um', funcao: 'SUPERVISOR' });
  const rep = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rep Um', funcao: 'REPOSITOR' });
  return { sup, rep };
}

test('regras puras: nota ponderada só com critérios aplicáveis e classificação por faixa', () => {
  assert.equal(notaFinalSupervisor([{ id: 'a', peso: 20, nota: 5, aplicavel: true }, { id: 'b', peso: 20, nota: 3, aplicavel: true }, { id: 'c', peso: 60, nota: null, aplicavel: false }]), 4);
  assert.equal(notaFinalSupervisor([{ id: 'a', peso: 20, nota: null, aplicavel: false }]), null);
  assert.equal(classificacaoSupervisor(4.5), 'Excelente'); assert.equal(classificacaoSupervisor(3.49), 'Satisfatório'); assert.equal(classificacaoSupervisor(1.4), 'Crítico'); assert.equal(classificacaoSupervisor(null), 'Sem dados suficientes');
  assert.equal(classificacaoSemanal(90), 'Excelente'); assert.equal(classificacaoSemanal(59.9), 'Plano de melhoria prioritário');
});

test('regra pura: a semana a avaliar é a última fechada (segunda a domingo)', () => {
  // Quarta-feira 2026-12-09 → semana 2026-11-30 a 2026-12-06; segunda 2026-12-07 também.
  assert.deepEqual(semanaAnterior(new Date('2026-12-09T10:00:00Z')), { inicio: '2026-11-30', fim: '2026-12-06' });
  assert.deepEqual(semanaAnterior(new Date('2026-12-07T08:00:00Z')), { inicio: '2026-11-30', fim: '2026-12-06' });
  // Domingo 23:30 em Luanda ainda é a mesma semana em curso.
  assert.deepEqual(semanaAnterior(new Date('2026-12-06T22:30:00Z')), { inicio: '2026-11-23', fim: '2026-11-29' });
});

test('trava: avaliação de supervisor refaz nota, classificação, avaliador e histórico no servidor', () => {
  const t = ambiente();
  try {
    const { sup } = equipa(t);
    const a = t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { supervisor_id: sup.id, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', criterios: crit([5, 4, null, 4, 5]), nota_final: 1, classificacao: 'x', avaliador_nome: 'Outro' });
    assert.equal(a.nota_final, 4.5); assert.equal(a.classificacao, 'Excelente'); assert.equal(a.supervisor_nome, 'Sup Um');
    assert.equal(a.avaliador_user_id, 'u-g1'); assert.equal(a.avaliador_nome, 'Gestor 1'); assert.match(String(a.historico), /criacao/);
    const b = t.registros.atualizar(t.gestor1, 'avaliacoes_supervisor', a.id, { criterios: crit([2, 2, 2, 2, 2]), plano_acao: 'Acompanhar a equipa' });
    assert.equal(b.nota_final, 2); assert.equal(b.classificacao, 'Abaixo do esperado'); assert.match(String(b.historico), /plano_acao/);
  } finally { t.fechar(); }
});

test('trava: critérios exigidos, nota 1–5, período coerente, só supervisores da empresa', () => {
  const t = ambiente();
  try {
    const { sup, rep } = equipa(t);
    const base = { supervisor_id: sup.id, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30' };
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, criterios: '[]' })).detalhes.erros.criterios);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, criterios: crit([6]) })).detalhes.erros.criterios);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, periodo_fim: '2026-10-01', criterios: crit([3]) })).detalhes.erros.periodo_fim);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, supervisor_id: rep.id, criterios: crit([3]) })).detalhes.erros.supervisor_id);
    const outra = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.criar(outra, 'avaliacoes_supervisor', { ...base, criterios: crit([3]) })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: plano com prazo ultrapassado fica PLANO_ATRASADO; supervisor não muda; promotor sem acesso', () => {
  const t = ambiente();
  try {
    const { sup } = equipa(t);
    const a = t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { supervisor_id: sup.id, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', criterios: crit([3]), prazo_plano: '2020-01-01' });
    assert.equal(a.status, 'PLANO_ATRASADO');
    const outro = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Sup Dois', funcao: 'SUPERVISOR' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'avaliacoes_supervisor', a.id, { supervisor_id: outro.id })).detalhes.erros.supervisor_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'avaliacoes_supervisor', { supervisor_id: sup.id, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', criterios: crit([3]) })).status >= 400);
    assert.ok(erroDe(() => t.registros.listar(t.promotor1, 'avaliacoes_supervisor', {})).status >= 400);
  } finally { t.fechar(); }
});

test('trava: avaliação semanal — semana, nota, classificação e avaliador do servidor; 6 respostas obrigatórias', () => {
  const t = ambiente();
  try {
    const { rep } = equipa(t);
    const semana = semanaAnterior();
    const r = t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais(3), ...TEXTO, semana_inicio: '2020-01-06', nota_final: 100, status: 'INSUFICIENTE' });
    assert.equal(r.semana_inicio, semana.inicio); assert.equal(r.semana_fim, semana.fim);
    assert.equal(r.nota_final, 75); assert.equal(r.classificacao, 'Consistente'); assert.equal(r.status, 'FINALIZADA');
    assert.equal(r.funcao, 'REPOSITOR'); assert.equal(r.avaliador_user_id, 'u-g1');
    const outro = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rep Dois', funcao: 'REPOSITOR' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: outro.id, criterios: semanais(3, ['melhoria']), ...TEXTO })).detalhes.erros.criterios);
  } finally { t.fechar(); }
});

test('trava: semanal — notas 0–4 ou NA; sem peso suficiente fica INSUFICIENTE e sem nota', () => {
  assert.equal(pontuarSemana('PROMOTOR', semanais('NA')).nota, null);
  assert.equal(pontuarSemana('PROMOTOR', semanais(4)).nota, 100);
  assert.ok(pontuarSemana('PROMOTOR', semanais(7)).erro);
  assert.ok(pontuarSemana('PROMOTOR', semanais(1.5)).erro);
  // Só 3 respondidas (peso 65: cumprimento 25 + qualidade 20 + evidências 20) → menos de 4 critérios → sem nota.
  const parcial = JSON.stringify([['cumprimento', 4], ['qualidade', 4], ['evidencias', 4], ['orientacao', 'NA'], ['aprendizagem', 'NA'], ['melhoria', 'NA']].map(([id, nota]) => ({ id, nota })));
  assert.equal(pontuarSemana('PROMOTOR', parcial).nota, null);
  assert.equal(pontuarSemana('PROMOTOR', parcial).cobertura, 65);
  // Supervisão usa os seus critérios.
  const sup = JSON.stringify(['acompanhamento', 'qualidade', 'regularidade', 'orientacao', 'aprendizagem', 'melhoria'].map((id) => ({ id, nota: 2 })));
  assert.equal(pontuarSemana('SUPERVISOR', sup).nota, 50);
  assert.ok(pontuarSemana('PROMOTOR', sup).erro);
});

test('trava: semanal — texto mínimo, uma por colaborador e semana, não se altera nem se substitui', () => {
  const t = ambiente();
  try {
    const { rep } = equipa(t);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais(3), orientacao: 'curto', plano_acao: 'curto' })).detalhes.erros.orientacao);
    const r = t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais('NA'), ...TEXTO });
    assert.equal(r.status, 'INSUFICIENTE'); assert.equal(r.nota_final, null);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais(4), ...TEXTO })).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'avaliacoes_semanais', r.id, { orientacao: 'Outra orientação bem mais longa.' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: semanal — colaborador inativo ou de outra empresa recusado; supervisor só avalia campo e só vê as suas', () => {
  const t = ambiente();
  try {
    const { sup, rep } = equipa(t);
    const inativo = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rep Fora', funcao: 'REPOSITOR', status: 'INATIVO' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: inativo.id, criterios: semanais(3), ...TEXTO })).detalhes.erros.colaborador_id);
    const gestor2 = { ...t.gestor1, id: 'u-g2', empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.criar(gestor2, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais(3), ...TEXTO })).status >= 400);
    const supUser = { id: 'u-s1', nome: 'Sup Um', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.registros.criar(supUser, 'avaliacoes_semanais', { colaborador_id: sup.id, criterios: JSON.stringify(['acompanhamento', 'qualidade', 'regularidade', 'orientacao', 'aprendizagem', 'melhoria'].map((id) => ({ id, nota: 3 }))), ...TEXTO })).detalhes.erros.colaborador_id);
    const feita = t.registros.criar(t.gestor1, 'avaliacoes_semanais', { colaborador_id: rep.id, criterios: semanais(3), ...TEXTO });
    assert.equal(t.registros.listar(supUser, 'avaliacoes_semanais', {}).itens.length, 0);
    assert.equal(t.registros.listar(t.gestor1, 'avaliacoes_semanais', {}).itens.length, 1);
    assert.ok(feita.id);
  } finally { t.fechar(); }
});

test('trava: supervisor só vê as avaliações que o avaliam, não cria e ninguém se avalia a si próprio', () => {
  const t = ambiente();
  try {
    const { sup } = equipa(t);
    const base = { supervisor_id: sup.id, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', criterios: crit([4]) };
    const minha = t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, supervisor_user_id: 'u-s1' });
    t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, supervisor_user_id: 'u-outro' });
    const supUser = { id: 'u-s1', nome: 'Sup Um', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    const vistas = t.registros.listar(supUser, 'avaliacoes_supervisor', {}).itens;
    assert.equal(vistas.length, 1); assert.equal(vistas[0]?.id, minha.id);
    assert.equal(t.registros.listar(t.gestor1, 'avaliacoes_supervisor', {}).itens.length, 2);
    assert.ok(erroDe(() => t.registros.criar(supUser, 'avaliacoes_supervisor', base)).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'avaliacoes_supervisor', { ...base, supervisor_user_id: 'u-g1' })).detalhes.erros.supervisor_id);
  } finally { t.fechar(); }
});
