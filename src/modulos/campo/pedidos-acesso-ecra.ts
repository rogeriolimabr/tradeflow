/** Regras puras do ecrã de Pedidos de acesso do campo (o servidor decide quem vê e trata; isto só ordena e resume). */

export type PedidoAcessoEcra = { id: string; email?: string | null; nome?: string | null; tipo?: string | null; rota?: string | null; motivo?: string | null; status?: string | null; criado_em?: string | null; resolvido_por_nome?: string | null };

/** Pendentes primeiro (o mais antigo à frente); depois tratados, o mais recente primeiro. */
export function ordenarPedidosAcesso<T extends PedidoAcessoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const aa = a.status === 'PENDENTE' ? 0 : 1;
    const bb = b.status === 'PENDENTE' ? 0 : 1;
    if (aa !== bb) return aa - bb;
    const c = (a.criado_em ?? '').localeCompare(b.criado_em ?? '');
    return aa === 0 ? c : -c;
  });
}

export function resumoDePedidosAcesso(lista: readonly PedidoAcessoEcra[]): { pendentes: number; alertas: number; tratados: number } {
  return {
    pendentes: lista.filter((p) => p.status === 'PENDENTE').length,
    alertas: lista.filter((p) => p.status === 'PENDENTE' && p.tipo === 'ALERTA_403').length,
    tratados: lista.filter((p) => p.status !== 'PENDENTE').length,
  };
}
