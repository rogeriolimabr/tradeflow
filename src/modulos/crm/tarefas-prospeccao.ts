// Regras puras de TarefasProspeccao / classificarVisitaOlive do Base44 (T62c): classificação normalizada e resumo por vendedor.
import { z } from 'zod';

export const CATEGORIAS_VISITA = ['MUITO_POSITIVO', 'POSITIVO', 'NEUTRO', 'NEGATIVO', 'SEM_INTERESSE'] as const;
export const AREAS_ACAO = ['atendimento', 'vendas', 'gestao'] as const;
export const ESTADOS_PENDENTES = ['PLANEADA', 'EM_ROTA', 'CHECKIN'] as const;
export const MAX_ACOES = 8;

const EntradaClassificacao = z.object({
  categoria: z.unknown(), score: z.unknown(), resumo: z.unknown(), acoes: z.unknown(), // tipo-unknown: resposta bruta da IA
}).partial();
const AcaoSugerida = z.object({ area: z.enum(AREAS_ACAO), acao: z.string().min(1) });

export type Classificacao = { categoria: (typeof CATEGORIAS_VISITA)[number]; score: number; resumo: string; acoes: { area: string; acao: string }[] };

/** Categoria fora da lista vira NEUTRO; score limitado a 0–100 (50 se não for número ou for 0); resumo ≤ 1000; ≤ 8 ações válidas, texto ≤ 300. */
export function normalizarClassificacao(entrada: unknown): Classificacao { // tipo-unknown: resposta bruta da IA
  const e = EntradaClassificacao.parse(entrada ?? {});
  const categoria = (CATEGORIAS_VISITA as readonly unknown[]).includes(e.categoria) ? (e.categoria as Classificacao['categoria']) : 'NEUTRO'; // tipo-unknown: resposta bruta da IA
  const score = Math.max(0, Math.min(100, Number(e.score) || 50)); // como no Base44: 0 ou inválido vira 50
  const acoes = Array.isArray(e.acoes)
    ? e.acoes.flatMap((a: unknown) => { const r = AcaoSugerida.safeParse(a); return r.success ? [{ area: r.data.area, acao: r.data.acao.slice(0, 300) }] : []; }).slice(0, MAX_ACOES) // tipo-unknown: resposta bruta da IA
    : [];
  return { categoria, score, resumo: String(e.resumo ?? '').slice(0, 1000), acoes };
}

export type TarefaResumo = { id: string; vendedor_user_id?: unknown; status?: unknown }; // tipo-unknown: resposta bruta da IA
export type ClassificacaoResumo = { tarefa_id?: unknown; score?: unknown }; // tipo-unknown: resposta bruta da IA
export type ResumoVendedor = { user_id: string; nome: string; total: number; pendentes: number; concluidas: number; classificadas: number; scoreMedio: number | null };

/** Resumo de coordenação por vendedor (réplica do modo `listar`). Tarefa sem vendedor agrupa em "(sem)". */
export function resumoPorVendedor(tarefas: readonly TarefaResumo[], classificacoes: readonly ClassificacaoResumo[], nomes: Readonly<Record<string, string>>): ResumoVendedor[] {
  const porTarefa = new Map(classificacoes.map((c) => [String(c.tarefa_id), c]));
  const grupos = new Map<string, ResumoVendedor & { soma: number; n: number }>();
  for (const t of tarefas) {
    const k = String(t.vendedor_user_id ?? '') || '(sem)';
    const g = grupos.get(k) ?? { user_id: k, nome: nomes[k] ?? k, total: 0, pendentes: 0, concluidas: 0, classificadas: 0, scoreMedio: null, soma: 0, n: 0 };
    g.total++;
    if ((ESTADOS_PENDENTES as readonly unknown[]).includes(t.status)) g.pendentes++; // tipo-unknown: resposta bruta da IA
    if (t.status === 'CONCLUIDA') g.concluidas++;
    const c = porTarefa.get(t.id);
    if (c) { g.classificadas++; if (typeof c.score === 'number') { g.soma += c.score; g.n++; } }
    grupos.set(k, g);
  }
  return [...grupos.values()].map(({ soma, n, ...r }) => ({ ...r, scoreMedio: n ? Math.round(soma / n) : null }));
}
