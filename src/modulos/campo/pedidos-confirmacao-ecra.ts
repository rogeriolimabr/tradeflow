/** Regras puras do ecrã de Pedidos de confirmação do supervisor (a decisão é do servidor, pelas ações aprovar/recusar; isto só ordena e resume). */

export type PedidoConfirmacaoEcra = { id: string; titulo: string; tipo?: string | null; status: string; prioridade?: string | null; colaborador_nome?: string | null; loja_nome?: string | null; criado_em?: string | null };

export const ROTULO_PEDIDO: Record<string, string> = { PENDENTE: 'Pendente', EM_ANALISE: 'Em análise', APROVADO: 'Aprovado', REPROVADO: 'Recusado' };
const EM_ABERTO = ['PENDENTE', 'EM_ANALISE'];
const PRIORIDADE: Record<string, number> = { URGENTE: 0, ALTA: 1, NORMAL: 2, BAIXA: 3 };

export function pedidoEmAberto(p: Pick<PedidoConfirmacaoEcra, 'status'>): boolean {
  return EM_ABERTO.includes(p.status);
}

/** Pendentes primeiro, por prioridade e do mais antigo ao mais novo (quem espera há mais tempo); decididos no fim, o mais recente primeiro. */
export function ordenarPedidos<T extends PedidoConfirmacaoEcra>(pedidos: readonly T[]): T[] {
  return [...pedidos].sort((a, b) => {
    const aberto = Number(!pedidoEmAberto(a)) - Number(!pedidoEmAberto(b));
    if (aberto) return aberto;
    if (pedidoEmAberto(a)) return (PRIORIDADE[a.prioridade ?? 'NORMAL'] ?? 9) - (PRIORIDADE[b.prioridade ?? 'NORMAL'] ?? 9) || (a.criado_em ?? '').localeCompare(b.criado_em ?? '');
    return (b.criado_em ?? '').localeCompare(a.criado_em ?? '');
  });
}

export function resumoDePedidos(pedidos: readonly PedidoConfirmacaoEcra[]): { porDecidir: number; urgentes: number; aprovados: number; recusados: number } {
  const abertos = pedidos.filter(pedidoEmAberto);
  return {
    porDecidir: abertos.length,
    urgentes: abertos.filter((p) => p.prioridade === 'URGENTE').length,
    aprovados: pedidos.filter((p) => p.status === 'APROVADO').length,
    recusados: pedidos.filter((p) => p.status === 'REPROVADO').length,
  };
}
