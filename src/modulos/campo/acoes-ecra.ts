/** Regras puras do ecrã de Ações do campo (o servidor guarda e calcula; isto só agrupa, ordena e resume para mostrar). */
export type AcaoEcra = {
  id: string; nome: string; tipo?: string | null; status: string; prioridade?: string | null;
  data_inicio?: string | null; data_fim?: string | null;
  orcamento_total?: number | null; custo_real_total?: number | null; roi?: number | null;
  percentagem_execucao?: number | null; meta_cobertura?: number | null;
};

export const ESTADOS_ACAO_ECRA = ['ativa', 'planeamento', 'rascunho', 'concluida', 'cancelada'] as const;
export const ROTULO_ESTADO_ACAO: Record<string, string> = {
  ativa: 'Ativas', planeamento: 'Em planeamento', rascunho: 'Rascunhos', concluida: 'Concluídas', cancelada: 'Canceladas',
};
export const COR_ESTADO_ACAO: Record<string, 'verde' | 'azul' | 'cinza' | 'roxo' | 'vermelho'> = {
  ativa: 'verde', planeamento: 'azul', rascunho: 'cinza', concluida: 'roxo', cancelada: 'vermelho',
};

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);

/** Dias que faltam até ao fim (0 = termina hoje; negativo = já passou). null sem data de fim. */
export function diasParaFim(a: AcaoEcra, hoje: string): number | null {
  return a.data_fim ? dias(hoje, a.data_fim) : null;
}

/** Ativa que já passou da data de fim: precisa de atenção (concluir ou prolongar). */
export function acaoAtrasada(a: AcaoEcra, hoje: string): boolean {
  const d = diasParaFim(a, hoje);
  return a.status === 'ativa' && d !== null && d < 0;
}

/** Percentagem de execução limitada a 0–100 (valores em falta contam 0). */
export function execucaoLimitada(a: AcaoEcra): number {
  const v = Number(a.percentagem_execucao ?? 0);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : 0;
}

/** Grupos por estado, na ordem do ecrã; em cada grupo, a prioridade ALTA e o fim mais próximo primeiro. Grupos vazios saem. */
export function gruposDeAcoes(acoes: readonly AcaoEcra[]): { estado: string; titulo: string; acoes: AcaoEcra[] }[] {
  const peso = (a: AcaoEcra) => (a.prioridade === 'ALTA' ? 0 : a.prioridade === 'BAIXA' ? 2 : 1);
  return ESTADOS_ACAO_ECRA
    .map((estado) => ({
      estado, titulo: ROTULO_ESTADO_ACAO[estado] ?? estado,
      acoes: acoes.filter((a) => a.status === estado)
        .sort((x, y) => peso(x) - peso(y) || String(x.data_fim ?? '9999').localeCompare(String(y.data_fim ?? '9999')) || x.nome.localeCompare(y.nome, 'pt')),
    }))
    .filter((g) => g.acoes.length > 0);
}

/** Resumo do topo: ativas, atrasadas e o orçamento/custo das ativas (Kz inteiros). */
export function resumoDeAcoes(acoes: readonly AcaoEcra[], hoje: string): { ativas: number; atrasadas: number; orcamento: number; custo: number } {
  const ativas = acoes.filter((a) => a.status === 'ativa');
  return {
    ativas: ativas.length,
    atrasadas: acoes.filter((a) => acaoAtrasada(a, hoje)).length,
    orcamento: ativas.reduce((s, a) => s + Math.max(0, Math.round(Number(a.orcamento_total ?? 0))), 0),
    custo: ativas.reduce((s, a) => s + Math.max(0, Math.round(Number(a.custo_real_total ?? 0))), 0),
  };
}
