/** Regras puras do ecrã de Pedidos de reposição da loja (o servidor decide quem vê e atende; isto só ordena e resume). */

export type ReposicaoEcra = { id: string; acao_nome?: string | null; ponto?: string | null; produto_nome?: string | null; quantidade?: number | null; unidade?: string | null; status?: string | null; solicitado_por_nome?: string | null; data?: string | null; motivo?: string | null; cobertura_dias?: number | null };

/** Abertos primeiro (o mais antigo à frente, porque espera há mais tempo); depois decididos, o mais recente primeiro. */
export function ordenarReposicoes<T extends ReposicaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const aa = a.status === 'ABERTO' ? 0 : 1;
    const bb = b.status === 'ABERTO' ? 0 : 1;
    if (aa !== bb) return aa - bb;
    const c = (a.data ?? '').localeCompare(b.data ?? '');
    return aa === 0 ? c : -c;
  });
}

export function resumoDeReposicoes(lista: readonly ReposicaoEcra[]): { abertos: number; atendidos: number; cancelados: number } {
  const n = (e: string) => lista.filter((r) => r.status === e).length;
  return { abertos: n('ABERTO'), atendidos: n('ATENDIDO'), cancelados: n('CANCELADO') };
}
