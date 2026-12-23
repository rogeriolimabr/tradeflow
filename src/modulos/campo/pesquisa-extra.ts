// Plano de ação, banco de perguntas e pesquisa do consumidor (PlanoAcaoPesquisa, BancoPerguntaPesquisa, PesquisaConsumidor do Base44).
import { errosPergunta } from './pesquisa-semanal.ts';

export const FUNCOES_BANCO = ['ESCRITORIO_GESTAO', 'SUPERVISOR', 'CAMPO', 'CONSUMIDOR', 'COORDENADOR'] as const;
/** A pesquisa do consumidor guarda no máximo 10 perguntas e 10 respostas (como o Base44). */
export const MAX_PERGUNTAS_CONSUMIDOR = 10;

/** Plano de ação: título obrigatório (≤200) e, se houver, e-mail do responsável com forma válida. */
export function errosPlano(p: { titulo: string | null; responsavelEmail: string | null }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!p.titulo || !p.titulo.trim()) e.titulo = 'Indica o título do plano.';
  else if (p.titulo.trim().length > 200) e.titulo = 'O título tem no máximo 200 letras.';
  if (p.responsavelEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.responsavelEmail.trim())) e.responsavel_email = 'E-mail do responsável inválido.';
  return e;
}

/** Pergunta do banco: as regras da pergunta semanal mais o dia da rotação (0 = fora da rotação, 1 = segunda … 7 = domingo). */
export function errosBanco(p: { enunciado: string | null; bloco: number | null; tipoResposta: string | null; opcoes: string[]; diaSemana: number | null }): Record<string, string> {
  const e = errosPergunta(p);
  if (p.diaSemana !== null && !(Number.isInteger(p.diaSemana) && p.diaSemana >= 0 && p.diaSemana <= 7)) e.dia_semana = 'O dia da semana vai de 0 (fora da rotação) a 7.';
  return e;
}

export interface ItemConsumidor { id: string; resposta: string }

/** Pesquisa do consumidor: nome obrigatório, todas as perguntas respondidas (por id ou, sem id, pela posição), idade 1–120 se dada. */
export function errosConsumidor(p: { nome: string | null; perguntas: { id: string }[]; respostas: ItemConsumidor[]; idade: number | null; genero?: string | null; exigeIdade?: boolean; exigeGenero?: boolean }): { campo: string; mensagem: string } | null {
  if (!p.perguntas.length || !p.respostas.length) return { campo: 'perguntas_json', mensagem: 'Perguntas e respostas são obrigatórias.' };
  if (p.perguntas.length > MAX_PERGUNTAS_CONSUMIDOR) return { campo: 'perguntas_json', mensagem: `No máximo ${MAX_PERGUNTAS_CONSUMIDOR} perguntas.` };
  if (p.respostas.length > MAX_PERGUNTAS_CONSUMIDOR) return { campo: 'respostas_json', mensagem: `No máximo ${MAX_PERGUNTAS_CONSUMIDOR} respostas.` };
  if (!p.nome || !p.nome.trim()) return { campo: 'consumidor_nome', mensagem: 'O nome do consumidor é obrigatório.' };
  const faltam = p.perguntas.filter((q, i) => {
    const r = p.respostas.find((x) => x.id && x.id === q.id) ?? p.respostas[i];
    return !r || !r.resposta.trim();
  }).length;
  if (faltam) return { campo: 'respostas_json', mensagem: `Falta responder a ${faltam} pergunta(s).` };
  if (p.idade !== null && !(Number.isInteger(p.idade) && p.idade >= 1 && p.idade <= 120)) return { campo: 'consumidor_idade', mensagem: 'A idade vai de 1 a 120.' };
  if (p.exigeIdade && p.idade === null) return { campo: 'consumidor_idade', mensagem: 'Falta a idade do consumidor.' };
  if (p.exigeGenero && !(p.genero ?? '').trim()) return { campo: 'genero', mensagem: 'Falta o género do consumidor.' };
  return null;
}

export interface PerguntaConsumidor { id: string; enunciado: string; tipo: 'OPCAO' | 'TEXTO'; opcoes: string[] }
interface LinhaBanco { id: string; enunciado: string | null; funcao_alvo: string | null; acao_id: string | null; tipo_resposta: string | null; opcoes: string | null; ordem: number | null; ativo: boolean | null }

/**
 * Perguntas do consumidor de uma ação (gerar_pesquisa do Base44, passo «banco»): só perguntas ativas para CONSUMIDOR,
 * da própria ação ou sem ação, por ordem. Sem nenhuma devolve lista vazia (o ecrã oculta o bloco); nunca inventa perguntas.
 * Máximo MAX_PERGUNTAS_CONSUMIDOR. A configuração própria da ação (pesquisa_consumidor_json) ainda não existe no TradeFlow.
 */
export function perguntasDoConsumidor(banco: LinhaBanco[], acaoId: string): PerguntaConsumidor[] {
  return banco
    .filter((b) => b.ativo !== false && b.funcao_alvo === 'CONSUMIDOR' && (!b.acao_id || b.acao_id === acaoId) && (b.enunciado ?? '').trim())
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .slice(0, MAX_PERGUNTAS_CONSUMIDOR)
    .map((b) => {
      let opcoes: string[] = [];
      try {
        const v: unknown = JSON.parse(b.opcoes ?? '[]'); // tipo-unknown: JSON gravado, validado a seguir
        if (Array.isArray(v)) opcoes = v.filter((x): x is string => typeof x === 'string');
      } catch { opcoes = []; }
      return { id: b.id, enunciado: (b.enunciado ?? '').trim().slice(0, 500), tipo: b.tipo_resposta === 'OPCAO' || opcoes.length ? 'OPCAO' : 'TEXTO', opcoes };
    });
}
