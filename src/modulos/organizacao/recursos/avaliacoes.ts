import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';

const DIA_MS = 86400000;
const FUSO_LUANDA = 'Africa/Luanda';

/** Dia (AAAA-MM-DD) em Luanda, onde a semana de trabalho fecha. */
export function diaLuanda(agora: Date = new Date()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: FUSO_LUANDA }).formatToParts(agora).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const somarDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);

/** Semana fechada mais recente (segunda a domingo anteriores à semana em curso), como previousWeek do Base44. */
export function semanaAnterior(agora: Date = new Date()): { inicio: string; fim: string } {
  const hoje = diaLuanda(agora);
  const diaSemana = (new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = segunda
  const segunda = somarDias(hoje, -diaSemana);
  return { inicio: somarDias(segunda, -7), fim: somarDias(segunda, -1) };
}

interface Criterio { id: string; nome?: string; peso: number; nota: number | null; aplicavel: boolean }

/** Nota final ponderada de 1 a 5 só com os critérios aplicáveis (null sem nenhum), 2 casas. */
export function notaFinalSupervisor(criterios: readonly Criterio[]): number | null {
  const ap = criterios.filter((c) => c.aplicavel && c.nota !== null);
  const peso = ap.reduce((z, c) => z + c.peso, 0);
  return peso > 0 ? Number((ap.reduce((z, c) => z + (c.nota ?? 0) * c.peso, 0) / peso).toFixed(2)) : null;
}
export function classificacaoSupervisor(nota: number | null): string {
  if (nota === null) return 'Sem dados suficientes';
  if (nota >= 4.5) return 'Excelente';
  if (nota >= 3.5) return 'Bom';
  if (nota >= 2.5) return 'Satisfatório';
  if (nota >= 1.5) return 'Abaixo do esperado';
  return 'Crítico';
}

/** Lê o texto JSON dos critérios; devolve null se não for uma lista. */
// tipo-unknown: resultado de JSON.parse de texto guardado
function lerLista(texto: unknown): unknown[] | null {
  // tipo-unknown: resultado de JSON.parse
  const ler = (): unknown => { try { return JSON.parse(String(texto ?? '')); } catch { return null; } };
  const p = ler();
  return Array.isArray(p) ? p : null;
}

/** Critérios da avaliação de supervisor: nota 1–5 ou vazia (não aplicável), peso ≥ 0. Devolve a lista limpa ou o erro. */
// tipo-unknown: o texto vem do formulário, sem tipo fixo
export function validarCriteriosSupervisor(texto: unknown): { criterios?: Criterio[]; erro?: string } {
  const lista = lerLista(texto);
  if (!lista || lista.length === 0) return { erro: 'Preencha pelo menos um critério.' };
  const criterios: Criterio[] = [];
  for (const bruto of lista) {
    // tipo-unknown: objeto lido de JSON
    const c = (bruto ?? {}) as Record<string, unknown>;
    const nota = c.nota === null || c.nota === undefined || c.nota === '' ? null : Number(c.nota);
    if (nota !== null && (!Number.isFinite(nota) || nota < 1 || nota > 5)) return { erro: 'Notas devem ser entre 1 e 5.' };
    const peso = Number(c.peso) || 0;
    if (peso < 0 || peso > 100) return { erro: 'O peso de cada critério vai de 0 a 100.' };
    criterios.push({ id: String(c.id ?? ''), nome: String(c.nome ?? ''), peso, nota, aplicavel: nota !== null });
  }
  return { criterios };
}

const entrada = (campo: string, anterior: string, novo: string, quem: string, id: string) => ({ data: new Date().toISOString(), autor_id: id, autor_nome: quem, campo, valor_anterior: anterior, valor_novo: novo });

const ESTADOS_SUP = [op('PENDENTE', 'Pendente', 'amarelo'), op('CONCLUIDA', 'Concluída', 'verde'), op('PLANO_ATRASADO', 'Plano atrasado', 'vermelho')];

/** Avaliação de um supervisor pela gestão (AvaliacaoSupervisor / avaliacaoSupervisorGerir): nota ponderada e histórico do servidor. */
export const avaliacoesSupervisor = definirRecurso({
  nome: 'avaliacoes_supervisor',
  rotulo: 'Avaliações de supervisores',
  singular: 'Avaliação de supervisor',
  icone: 'alvo',
  campoTitulo: 'supervisor_nome',
  ordemPadrao: '-periodo_fim',
  descricao: 'Avaliação periódica de cada supervisor por critérios com peso, plano de ação e histórico de alterações.',
  campos: [
    { nome: 'supervisor_id', rotulo: 'Supervisor avaliado', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: ['SUPERVISOR'] }, obrigatorio: true, lista: true, filtro: true },
    { nome: 'supervisor_nome', rotulo: 'Nome do supervisor', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'supervisor_user_id', rotulo: 'Utilizador do supervisor (ID)', tipo: 'texto', max: 80, oculto: true },
    { nome: 'tipo_periodo', rotulo: 'Tipo de período', tipo: 'enum', opcoes: [op('SEMANAL', 'Semanal'), op('MENSAL', 'Mensal'), op('PERSONALIZADO', 'Personalizado')], padrao: 'MENSAL', lista: true, filtro: true },
    { nome: 'periodo_inicio', rotulo: 'Início do período', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'periodo_fim', rotulo: 'Fim do período', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'criterios', rotulo: 'Critérios (JSON: id, nome, peso, nota 1–5 ou vazio)', tipo: 'textoLongo', obrigatorio: true, max: 8000 },
    { nome: 'nota_final', rotulo: 'Nota final (1–5)', tipo: 'numero', somenteLeitura: true, min: 1, max: 5, lista: true },
    { nome: 'classificacao', rotulo: 'Classificação', tipo: 'texto', somenteLeitura: true, max: 60, lista: true },
    { nome: 'pontos_fortes', rotulo: 'Pontos fortes', tipo: 'textoLongo', max: 2000 },
    { nome: 'pontos_melhorar', rotulo: 'Pontos a melhorar', tipo: 'textoLongo', max: 2000 },
    { nome: 'plano_acao', rotulo: 'Plano de ação', tipo: 'textoLongo', max: 2000, secao: 'Plano de ação' },
    { nome: 'responsavel_plano', rotulo: 'Responsável pelo plano', tipo: 'texto', max: 120, secao: 'Plano de ação' },
    { nome: 'prazo_plano', rotulo: 'Prazo do plano', tipo: 'data', secao: 'Plano de ação' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS_SUP, padrao: 'CONCLUIDA', lista: true, filtro: true },
    { nome: 'evidencias_ids', rotulo: 'Evidências relacionadas (IDs, JSON)', tipo: 'textoLongo', max: 4000, oculto: true },
    { nome: 'avaliador_user_id', rotulo: 'Avaliador (ID)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'avaliador_nome', rotulo: 'Avaliador', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'avaliador_role', rotulo: 'Função do avaliador', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'historico', rotulo: 'Histórico de alterações (JSON)', tipo: 'textoLongo', somenteLeitura: true, max: 60000, oculto: true },
  ],
  // A gestão e o cliente veem todas; o supervisor só as que o avaliam.
  escopo: (r, { usuario, pode }) => pode('ver_todos', 'avaliacoes_supervisor') || r.supervisor_user_id === usuario.id || r.avaliador_user_id === usuario.id,
  pendencias: [
    { chave: 'pendentes', rotulo: 'Avaliações pendentes', teste: (r) => r.status === 'PENDENTE' },
    { chave: 'planos_atrasados', rotulo: 'Planos de ação atrasados', teste: (r) => r.status === 'PLANO_ATRASADO' },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, servicos }) {
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      const quem = usuario.nome ?? '';
      // Supervisor: tem de ser da mesma empresa e função SUPERVISOR; não muda depois de criada.
      if (atual && 'supervisor_id' in valores && valores.supervisor_id !== atual.supervisor_id) erros.supervisor_id = 'O supervisor avaliado não muda; crie outra avaliação.';
      const sup = vazio(final.supervisor_id) ? null : servicos.store.obter('colaboradores', String(final.supervisor_id));
      if (!sup || sup.empresa_id !== (atual?.empresa_id ?? usuario.empresa_id ?? sup.empresa_id) || sup.funcao !== 'SUPERVISOR') erros.supervisor_id = erros.supervisor_id ?? 'Supervisor não pertence à sua empresa.';
      else fixar('supervisor_nome', String(sup.nome ?? ''));
      // Ninguém se avalia a si próprio.
      if (!vazio(final.supervisor_user_id) && final.supervisor_user_id === usuario.id) erros.supervisor_id = 'Não pode avaliar a si próprio.';
      // Período válido.
      if (!vazio(final.periodo_inicio) && !vazio(final.periodo_fim) && String(final.periodo_fim) < String(final.periodo_inicio)) erros.periodo_fim = 'O fim do período não pode ser antes do início.';
      // Critérios: validados e nota/classificação sempre refeitas pelo servidor.
      const v = validarCriteriosSupervisor(final.criterios);
      if (v.erro || !v.criterios) erros.criterios = v.erro ?? 'Critérios inválidos.';
      else {
        fixar('criterios', JSON.stringify(v.criterios));
        const nota = notaFinalSupervisor(v.criterios);
        fixar('nota_final', nota); fixar('classificacao', classificacaoSupervisor(nota));
      }
      // Plano de ação com prazo ultrapassado fica PLANO_ATRASADO; uma avaliação em curso fica PENDENTE.
      if (final.status === 'CONCLUIDA' && !vazio(final.prazo_plano) && String(final.prazo_plano) < diaLuanda()) fixar('status', 'PLANO_ATRASADO');
      // Avaliador e histórico: só do servidor.
      if (!atual) {
        fixar('avaliador_user_id', usuario.id); fixar('avaliador_nome', quem); fixar('avaliador_role', String(usuario.papel ?? ''));
        fixar('historico', JSON.stringify([entrada('criacao', '', 'Avaliação criada', quem, usuario.id)]));
        return;
      }
      for (const k of ['avaliador_user_id', 'avaliador_nome', 'avaliador_role'] as const) fixar(k, String(atual[k] ?? ''));
      const lista = lerLista(atual.historico) ?? [];
      for (const k of ['criterios', 'pontos_fortes', 'pontos_melhorar', 'plano_acao', 'responsavel_plano', 'prazo_plano', 'status'] as const) {
        const antes = String(atual[k] ?? ''); const depois = String(final[k] ?? '');
        if (depois !== '' && depois !== antes) lista.push(entrada(k, k === 'criterios' ? '' : antes, k === 'criterios' ? 'atualizado' : depois, quem, usuario.id));
      }
      fixar('historico', JSON.stringify(lista));
    },
  },
});

// ---------------------------------------------------------------------------------------------------------------------
// Avaliação semanal da equipa (AvaliacaoSemanalOperacional / avaliacaoSemanalEquipa)

/** Critérios de cada função: id e peso (somam 100). Supervisão tem 6 critérios próprios; campo e comercial partilham a forma. */
export function criteriosSemanais(funcao: string): ReadonlyArray<{ id: string; peso: number }> {
  const f = funcao.toUpperCase();
  const base = ['SUPERVISOR', 'COORDENADOR', 'GERENTE', 'GESTOR'].includes(f)
    ? [['acompanhamento', 25], ['qualidade', 20], ['regularidade', 20]]
    : [['cumprimento', 25], ['qualidade', 20], ['evidencias', 20]];
  return [...base, ['orientacao', 15], ['aprendizagem', 10], ['melhoria', 10]].map(([id, peso]) => ({ id: String(id), peso: Number(peso) }));
}

export function classificacaoSemanal(nota: number | null): string {
  if (nota === null) return 'Sem nota';
  if (nota >= 90) return 'Excelente';
  if (nota >= 75) return 'Consistente';
  if (nota >= 60) return 'Em desenvolvimento';
  return 'Plano de melhoria prioritário';
}

/** Notas da semana: 0–4 ou 'NA'. Nota final 0–100 só com ≥ 4 critérios respondidos que somem ≥ 65 de peso; senão fica sem nota. */
// tipo-unknown: o texto vem do formulário, sem tipo fixo
export function pontuarSemana(funcao: string, texto: unknown): { erro?: string; criterios?: Array<{ id: string; peso: number; nota: number | null; aplicavel: boolean }>; nota?: number | null; cobertura?: number } {
  const lista = lerLista(texto);
  const esperados = criteriosSemanais(funcao);
  if (!lista || lista.length !== esperados.length) return { erro: 'Preencha todas as perguntas com uma opção ou Não aplicável.' };
  // tipo-unknown: objeto lido de JSON
  const porId = new Map(lista.map((x) => { const o = (x ?? {}) as Record<string, unknown>; return [String(o.id ?? ''), o.nota] as const; }));
  const criterios: Array<{ id: string; peso: number; nota: number | null; aplicavel: boolean }> = [];
  for (const e of esperados) {
    if (!porId.has(e.id)) return { erro: 'Preencha todas as perguntas com uma opção ou Não aplicável.' };
    const bruta = porId.get(e.id);
    if (bruta !== 'NA' && !(typeof bruta === 'number' && Number.isInteger(bruta) && bruta >= 0 && bruta <= 4)) return { erro: 'Resposta inválida; use opções de 0 a 4 ou Não aplicável.' };
    const nota = bruta === 'NA' ? null : Number(bruta);
    criterios.push({ id: e.id, peso: e.peso, nota, aplicavel: nota !== null });
  }
  const resp = criterios.filter((c) => c.aplicavel);
  const peso = resp.reduce((z, c) => z + c.peso, 0);
  const valida = resp.length >= 4 && peso >= 65;
  return { criterios, cobertura: peso, nota: valida ? Number((resp.reduce((z, c) => z + (c.nota ?? 0) * c.peso, 0) / peso / 4 * 100).toFixed(1)) : null };
}

/** Avaliação semanal de um colaborador pelo responsável: uma por colaborador e semana, só da semana fechada, não se substitui. */
export const avaliacoesSemanais = definirRecurso({
  nome: 'avaliacoes_semanais',
  rotulo: 'Avaliações semanais da equipa',
  singular: 'Avaliação semanal',
  icone: 'alvo',
  campoTitulo: 'colaborador_nome',
  ordemPadrao: '-semana_inicio',
  descricao: 'Avaliação estruturada da semana anterior de cada colaborador, com orientação e plano de melhoria.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome do colaborador', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'texto', somenteLeitura: true, max: 40, lista: true },
    { nome: 'semana_inicio', rotulo: 'Início da semana (segunda)', tipo: 'data', somenteLeitura: true, lista: true },
    { nome: 'semana_fim', rotulo: 'Fim da semana (domingo)', tipo: 'data', somenteLeitura: true },
    { nome: 'criterios', rotulo: 'Respostas (JSON: id e nota 0–4 ou "NA")', tipo: 'textoLongo', obrigatorio: true, max: 8000 },
    { nome: 'nota_final', rotulo: 'Nota final (0–100)', tipo: 'numero', somenteLeitura: true, min: 0, max: 100, lista: true },
    { nome: 'cobertura_criterios', rotulo: 'Peso respondido', tipo: 'inteiro', somenteLeitura: true, min: 0, max: 100 },
    { nome: 'classificacao', rotulo: 'Classificação', tipo: 'texto', somenteLeitura: true, max: 60, lista: true },
    { nome: 'orientacao', rotulo: 'Orientação dada (mín. 20 caracteres)', tipo: 'textoLongo', obrigatorio: true, max: 1800 },
    { nome: 'plano_acao', rotulo: 'Plano de melhoria (mín. 15 caracteres)', tipo: 'textoLongo', obrigatorio: true, max: 1800 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('FINALIZADA', 'Finalizada', 'verde'), op('INSUFICIENTE', 'Evidência insuficiente', 'amarelo')], padrao: 'FINALIZADA', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'avaliador_user_id', rotulo: 'Avaliador (ID)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'avaliador_nome', rotulo: 'Avaliador', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'avaliador_role', rotulo: 'Função do avaliador', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'chave_semanal', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 200, oculto: true },
  ],
  unicos: [['chave_semanal']],
  // A gestão e o cliente veem todas; o supervisor só as que fez.
  escopo: (r, { usuario, pode }) => pode('ver_todos', 'avaliacoes_semanais') || r.avaliador_user_id === usuario.id,
  pendencias: [{ chave: 'insuficientes', rotulo: 'Avaliações sem evidência suficiente', teste: (r) => r.status === 'INSUFICIENTE' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, servicos }) {
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      // O relatório da semana não se substitui nem se corrige.
      if (atual) { erros.colaborador_id = 'A avaliação semanal já gravada não se altera nem se substitui.'; return; }
      const colab = vazio(final.colaborador_id) ? null : servicos.store.obter('colaboradores', String(final.colaborador_id));
      if (!colab || colab.status !== 'ATIVO' || (usuario.empresa_id && colab.empresa_id !== usuario.empresa_id)) { erros.colaborador_id = 'Colaborador fora da sua equipa ou sem autorização.'; return; }
      // O supervisor só avalia repositores e promotores; gestão e cliente avaliam toda a equipa ativa.
      if (!pode(usuario, 'ver_todos', 'avaliacoes_semanais') && !['REPOSITOR', 'PROMOTOR'].includes(String(colab.funcao))) { erros.colaborador_id = 'O supervisor só avalia repositores e promotores.'; return; }
      // Semana: sempre a última semana fechada (segunda a domingo), calculada pelo servidor.
      const semana = semanaAnterior();
      fixar('semana_inicio', semana.inicio); fixar('semana_fim', semana.fim);
      fixar('colaborador_nome', String(colab.nome ?? '')); fixar('funcao', String(colab.funcao ?? ''));
      fixar('chave_semanal', `${colab.empresa_id}|${semana.inicio}|${colab.id}`);
      // Respostas e nota: refeitas pelo servidor.
      const p = pontuarSemana(String(colab.funcao ?? ''), final.criterios);
      if (p.erro || !p.criterios) erros.criterios = p.erro ?? 'Respostas inválidas.';
      else { fixar('criterios', JSON.stringify(p.criterios)); fixar('nota_final', p.nota ?? null); fixar('cobertura_criterios', p.cobertura ?? 0); fixar('classificacao', classificacaoSemanal(p.nota ?? null)); fixar('status', p.nota === null ? 'INSUFICIENTE' : 'FINALIZADA'); }
      const orientacao = String(final.orientacao ?? '').trim(); const plano = String(final.plano_acao ?? '').trim();
      if (orientacao.length < 20) erros.orientacao = 'Descreva uma orientação (20+ caracteres).';
      if (plano.length < 15) erros.plano_acao = 'Descreva um plano de melhoria (15+ caracteres).';
      fixar('avaliador_user_id', usuario.id); fixar('avaliador_nome', usuario.nome ?? ''); fixar('avaliador_role', String(usuario.papel ?? ''));
    },
  },
});
