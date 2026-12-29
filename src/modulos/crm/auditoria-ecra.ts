/** Regras puras do ecrã «Auditoria de edições» (só leitura; o snapshot das operações nunca se mostra e o servidor decide tudo). */

export type RegistoAuditoriaEcra = { id: string; entidade?: string | null; tipo?: string | null; resumo?: string | null; utilizador_nome?: string | null; data_hora?: string | null; arquivado?: boolean };
export type OperacaoControloEcra = { id: string; entidade?: string | null; estado?: string | null; motivo_manual?: string | null; criado_em?: string | null; arquivado?: boolean };

const PESO_ESTADO: Record<string, number> = { MANUAL: 0, PENDENTE: 1, CONFIRMADA: 2 };
const peso = (estado: string | null | undefined): number => PESO_ESTADO[String(estado ?? '')] ?? 1;
const texto = (v: string | null | undefined): string => String(v ?? '');

/** Revisão manual primeiro, depois pendentes, depois confirmadas; dentro de cada estado, a mais recente primeiro. */
export function ordenarOperacoes<T extends OperacaoControloEcra>(lista: readonly T[]): T[] {
  return lista.filter((o) => !o.arquivado).sort((a, b) => peso(a.estado) - peso(b.estado) || texto(b.criado_em).localeCompare(texto(a.criado_em)));
}

/** Registos de auditoria do mais recente para o mais antigo. */
export function ordenarRegistos<T extends RegistoAuditoriaEcra>(lista: readonly T[]): T[] {
  return lista.filter((r) => !r.arquivado).sort((a, b) => texto(b.data_hora).localeCompare(texto(a.data_hora)));
}

export type ResumoAuditoria = { registos: number; porEntidade: { entidade: string; total: number }[]; manuais: number; pendentes: number; confirmadas: number };

/** Contagens do topo do ecrã: registos por entidade (maior primeiro) e operações por estado. */
export function resumoDaAuditoria(registos: readonly RegistoAuditoriaEcra[], operacoes: readonly OperacaoControloEcra[]): ResumoAuditoria {
  const contagem = new Map<string, number>();
  const regs = registos.filter((r) => !r.arquivado);
  for (const r of regs) { const e = texto(r.entidade) || 'Sem entidade'; contagem.set(e, (contagem.get(e) ?? 0) + 1); }
  const ops = operacoes.filter((o) => !o.arquivado);
  const conta = (estado: string) => ops.filter((o) => o.estado === estado).length;
  return {
    registos: regs.length,
    porEntidade: [...contagem].map(([entidade, total]) => ({ entidade, total })).sort((a, b) => b.total - a.total || a.entidade.localeCompare(b.entidade)),
    manuais: conta('MANUAL'), pendentes: conta('PENDENTE'), confirmadas: conta('CONFIRMADA'),
  };
}

export type ListaPaginada = { itens?: readonly object[]; total?: number };

/** Total de uma lista paginada do servidor: o `total` dele (conta mesmo o que ficou de fora da página); sem `total`, o que veio. */
export function totalDaLista(lista: ListaPaginada | null | undefined): number {
  const n = lista?.total;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : (lista?.itens?.length ?? 0);
}

/** Contagens por estado de operação a partir das três listas pedidas ao servidor por estado (não da página mista das mais recentes). */
export function totaisOperacoes(manuais: ListaPaginada | null | undefined, pendentes: ListaPaginada | null | undefined, confirmadas: ListaPaginada | null | undefined): { manuais: number; pendentes: number; confirmadas: number } {
  return { manuais: totalDaLista(manuais), pendentes: totalDaLista(pendentes), confirmadas: totalDaLista(confirmadas) };
}
