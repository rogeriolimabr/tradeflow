// Regras puras da pesquisa semanal por função (réplica de base44/shared/pesquisaFuncao.ts e da função pesquisaCampo). Não lê nem grava nada.

export type ConjuntoPesquisa = 'ESCRITORIO_GESTAO' | 'SUPERVISOR' | 'CAMPO';
export const CONJUNTOS: readonly ConjuntoPesquisa[] = ['ESCRITORIO_GESTAO', 'SUPERVISOR', 'CAMPO'];
export const TIPOS_RESPOSTA = ['TEXTO', 'LOJA', 'OPCAO'] as const;
export const TIPOS_PERGUNTA = ['DIA', 'CONQUISTA', 'IA', 'LIVRE'] as const;

/** Blocos obrigatórios: 1, 2 e o «amanhã» (6). Só se exigem os que têm perguntas para a pessoa. */
export const BLOCOS_OBRIGATORIOS: readonly number[] = [1, 2, 6];
export const BLOCO_AMANHA = 6;
/** Uma resposta só conta com pelo menos 3 letras (já sem espaços nas pontas) e guarda-se até 2000. */
export const MIN_RESPOSTA = 3;
export const MAX_RESPOSTA = 2000;

const ESCRITORIO = new Set(['COORDENADOR', 'GERENTE']);
const CAMPO = new Set(['PROMOTOR', 'REPOSITOR']);

/** Função do colaborador → conjunto de perguntas. Função vazia ou sem conjunto (ex.: MOTORISTA, OUTRO) ⇒ null (não responde). */
export function conjuntoPorFuncao(funcao: string | null | undefined): ConjuntoPesquisa | null {
  const f = String(funcao ?? '').toUpperCase().trim();
  if (!f) return null;
  if (f === 'SUPERVISOR') return 'SUPERVISOR';
  if (CAMPO.has(f)) return 'CAMPO';
  if (ESCRITORIO.has(f)) return 'ESCRITORIO_GESTAO';
  return null;
}

/** Erros de uma pergunta: enunciado obrigatório, bloco 1–6, opções só (e obrigatórias) para OPCAO. */
export function errosPergunta(p: { enunciado: string | null; bloco: number | null; tipoResposta: string | null; opcoes: string[] }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!p.enunciado || !p.enunciado.trim()) e.enunciado = 'Escreve a pergunta.';
  if (p.bloco !== null && !(Number.isInteger(p.bloco) && p.bloco >= 1 && p.bloco <= 6)) e.bloco = 'O bloco vai de 1 a 6.';
  if (p.tipoResposta === 'OPCAO' && p.opcoes.filter((o) => o.trim()).length < 2) e.opcoes = 'Uma pergunta de opção precisa de pelo menos duas opções.';
  if (p.tipoResposta !== 'OPCAO' && p.opcoes.length) e.opcoes = 'Só as perguntas de opção têm opções.';
  return e;
}

/** Erro da pesquisa: semana e título obrigatórios; data fim não antes da de início; pontos por resposta ≥ 0. */
export function errosPesquisa(p: { semana: string | null; titulo: string | null; inicio: string | null; fim: string | null; pontos: number | null }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!p.semana || !p.semana.trim()) e.semana = 'Indica a semana.';
  if (!p.titulo || !p.titulo.trim()) e.titulo = 'Indica o título.';
  if (p.inicio && p.fim && p.fim < p.inicio) e.data_fim = 'A data de fim não pode ser antes da de início.';
  if (p.pontos !== null && !(Number.isFinite(p.pontos) && p.pontos >= 0)) e.pontos_por_acerto = 'Os pontos não podem ser negativos.';
  return e;
}

export interface PerguntaResp { id: string; bloco: number; opcoes: string[]; tipoResposta: string }

/** Perguntas do conjunto da pessoa (ESCRITORIO_GESTAO, SUPERVISOR ou CAMPO). Só a versão atual conta. O enum de `funcao_alvo` não tem funções exatas, por isso o ramo «tema TRADEFLOW por função exata» foi retirado (#254). */
// tipo-unknown: linhas dos recursos, só se leem funcao_alvo e versao_pergunta
export function perguntasDoConjunto<T extends object>(todas: T[], conjunto: ConjuntoPesquisa): T[] {
  return todas.filter((linha) => {
    const p = linha as Record<string, unknown>; // tipo-unknown: linhas dos recursos, só se leem alguns campos
    if (p.versao_pergunta && p.versao_pergunta !== 'atual') return false;
    return p.funcao_alvo === conjunto;
  });
}

export interface ResultadoResposta {
  erro: { status: number; mensagem: string } | null;
  detalhe: { pergunta_id: string; bloco: number; resposta: string }[];
  respondidas: number; total: number; aproveitamento: number; pontos: number;
}

/**
 * Valida e pontua uma resposta: cada bloco obrigatório (1, 2, 6) com perguntas precisa de pelo menos uma resposta com ≥3 letras;
 * pergunta de opção só aceita uma das opções; aproveitamento = respondidas ÷ total; pontos = perguntas dos blocos obrigatórios × pontos por resposta.
 */
// tipo-unknown: respostas vindas do cliente, cada uma lida como texto e validada
export function avaliarResposta(perguntas: PerguntaResp[], dadas: Record<string, unknown>, pontosPorResposta: number): ResultadoResposta {
  const vazioRes = { detalhe: [], respondidas: 0, total: perguntas.length, aproveitamento: 0, pontos: 0 };
  if (!perguntas.length) return { ...vazioRes, erro: { status: 400, mensagem: 'Pesquisa sem perguntas para a tua função.' } };
  const detalhe: ResultadoResposta['detalhe'] = [];
  const preenchido = new Set<number>();
  for (const p of perguntas) {
    const texto = String(dadas[p.id] ?? '').trim();
    if (texto.length < MIN_RESPOSTA) continue;
    if (p.tipoResposta === 'OPCAO' && !p.opcoes.includes(texto)) return { ...vazioRes, erro: { status: 400, mensagem: 'Escolhe uma das opções indicadas.' } };
    preenchido.add(p.bloco);
    detalhe.push({ pergunta_id: p.id, bloco: p.bloco, resposta: texto.slice(0, MAX_RESPOSTA) });
  }
  const blocosComPerguntas = new Set(perguntas.map((p) => p.bloco));
  for (const b of BLOCOS_OBRIGATORIOS) {
    if (blocosComPerguntas.has(b) && !preenchido.has(b)) return { ...vazioRes, erro: { status: 400, mensagem: `O bloco ${b === BLOCO_AMANHA ? 'Amanhã' : b} é obrigatório.` } };
  }
  const obrigatorias = perguntas.filter((p) => BLOCOS_OBRIGATORIAS_INCLUI(p.bloco)).length;
  return {
    erro: null, detalhe, respondidas: detalhe.length, total: perguntas.length,
    aproveitamento: Math.round((detalhe.length / perguntas.length) * 100), pontos: obrigatorias * pontosPorResposta,
  };
}
const BLOCOS_OBRIGATORIAS_INCLUI = (b: number): boolean => BLOCOS_OBRIGATORIOS.includes(b);

/** Dia da semana (1 = segunda … 7 = domingo) de uma data AAAA-MM-DD. */
export function diaDaSemana(data: string): number {
  const d = new Date(`${data}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}


/**
 * Perguntas do banco que entram na pesquisa do dia (réplica da semeadura de pesquisaCampo): só ativas, da versão «atual», sem ação
 * e para um dos três conjuntos (o consumidor fica de fora); o tema TRADEFLOW entra sempre, as outras só no seu dia da rotação (por bloco e ordem).
 */
export function perguntasDoDia<T extends Record<string, unknown>>(banco: T[], dia: number): T[] { // tipo-unknown: linha genérica do armazém
  const num = (v: unknown) => Number(v ?? 0) || 0; // tipo-unknown: valor do armazém genérico, convertido em número
  const validas = banco.filter((q) => q.ativo !== false && String(q.versao_pergunta ?? 'atual') === 'atual' && !q.acao_id
    && (CONJUNTOS as readonly string[]).includes(String(q.funcao_alvo ?? '')));
  const ehTradeflow = (q: T) => String(q.tema ?? '').toUpperCase() === 'TRADEFLOW';
  const tradeflow = validas.filter(ehTradeflow).sort((a, b) => num(a.ordem) - num(b.ordem));
  const rotacao = validas.filter((q) => !ehTradeflow(q) && num(q.dia_semana) === dia).sort((a, b) => (num(a.bloco) || 1) - (num(b.bloco) || 1) || num(a.ordem) - num(b.ordem));
  return [...tradeflow, ...rotacao];
}
