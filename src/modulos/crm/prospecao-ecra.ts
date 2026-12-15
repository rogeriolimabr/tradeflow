/** Regras puras do ecrã de Prospeção (só lê e agrupa; o servidor decide quem vê cada tarefa e cada aprovação). */
import { ESTADOS_PENDENTES } from './tarefas-prospeccao.ts';

export type TarefaEcra = { id: string; cliente_nome?: string | null; vendedor_nome?: string | null; data?: string | null; status?: string | null; objetivo?: string | null; resultado?: string | null; arquivado?: boolean };
export type AprovacaoEcra = { id: string; status?: string | null; arquivado?: boolean };
export type ClassificacaoEcra = { tarefa_id?: string | null; score?: number | null };

const ativa = (t: TarefaEcra) => !t.arquivado;
const pendente = (t: TarefaEcra) => (ESTADOS_PENDENTES as readonly string[]).includes(String(t.status));

export type ResumoProspecao = { total: number; porExecutar: number; concluidas: number; semResultado: number; naoLocalizadas: number; aprovacoesPorDecidir: number; scoreMedio: number | null };

/** Contagens do topo: visitas por executar, concluídas, concluídas sem resultado, não localizadas, aprovações por decidir e score médio das classificadas. */
export function resumirProspecao(tarefas: readonly TarefaEcra[], aprovacoes: readonly AprovacaoEcra[], classificacoes: readonly ClassificacaoEcra[]): ResumoProspecao {
  const v = tarefas.filter(ativa);
  const ids = new Set(v.map((t) => t.id));
  const scores = classificacoes.filter((c) => c.tarefa_id && ids.has(c.tarefa_id) && typeof c.score === 'number').map((c) => c.score as number);
  return {
    total: v.length,
    porExecutar: v.filter(pendente).length,
    concluidas: v.filter((t) => t.status === 'CONCLUIDA').length,
    semResultado: v.filter((t) => t.status === 'CONCLUIDA' && !(t.resultado ?? '').trim()).length,
    naoLocalizadas: v.filter((t) => t.status === 'NAO_LOCALIZADA').length,
    aprovacoesPorDecidir: aprovacoes.filter((a) => !a.arquivado && a.status === 'PENDENTE').length,
    scoreMedio: scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : null,
  };
}

export type GrupoTarefas = { data: string; tarefas: TarefaEcra[] };

/** Visitas por executar agrupadas por dia (do mais próximo ao mais distante; sem data no fim), por nome do prospeto dentro do dia. */
export function visitasPorExecutarPorDia(tarefas: readonly TarefaEcra[]): GrupoTarefas[] {
  const grupos = new Map<string, TarefaEcra[]>();
  for (const t of tarefas.filter((x) => ativa(x) && pendente(x))) {
    const d = t.data ?? '';
    grupos.set(d, [...(grupos.get(d) ?? []), t]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
    .map(([data, ts]) => ({ data, tarefas: [...ts].sort((x, y) => String(x.cliente_nome ?? '').localeCompare(String(y.cliente_nome ?? ''), 'pt')) }));
}

/** Concluídas sem resultado registado: o Base44 só avisa, por isso o ecrã lista-as para o vendedor completar. */
export function concluidasSemResultado(tarefas: readonly TarefaEcra[]): TarefaEcra[] {
  return tarefas.filter((t) => ativa(t) && t.status === 'CONCLUIDA' && !(t.resultado ?? '').trim());
}
