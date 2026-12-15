/** Regras puras dos ecrãs de Materiais da ação e Pedidos de material (o servidor decide quem vê, calcula o custo e decide os pedidos; isto só ordena e resume). */

export type MaterialAcaoEcra = { id: string; acao_id?: string | null; item?: string | null; qtd_necessaria?: number | null; qtd_disponivel?: number | null; custo_total?: number | null; status?: string | null; fornecedor?: string | null; local_colocacao?: string | null; data_entrega_prevista?: string | null };
export type PedidoMaterialEcra = { id: string; acao_nome?: string | null; ponto?: string | null; colaborador_nome?: string | null; material_nome?: string | null; quantidade?: number | null; unidade?: string | null; motivo?: string | null; status?: string | null; data?: string | null; decidido_por_nome?: string | null };

const FASE_MATERIAL: Record<string, number> = { POR_ENCOMENDAR: 0, ENCOMENDADO: 1, RECEBIDO: 2, DISTRIBUIDO: 3 };

/** Por tratar primeiro (por encomendar, encomendado, recebido, distribuído); dentro da fase, entrega prevista mais próxima à frente (sem data no fim). */
export function ordenarMateriais<T extends MaterialAcaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const f = (FASE_MATERIAL[a.status ?? ''] ?? 9) - (FASE_MATERIAL[b.status ?? ''] ?? 9);
    if (f !== 0) return f;
    const da = a.data_entrega_prevista ?? '9999-99-99';
    const db = b.data_entrega_prevista ?? '9999-99-99';
    return da.localeCompare(db) || (a.item ?? '').localeCompare(b.item ?? '', 'pt');
  });
}

/** Custo total em Kz (valores não numéricos contam 0) e quantos materiais ainda faltam (disponível abaixo do necessário, fora os distribuídos). */
export function resumoDeMateriais(lista: readonly MaterialAcaoEcra[]): { custoTotal: number; itens: number; emFalta: number } {
  const n = (v: number | null | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    custoTotal: lista.reduce((s, m) => s + n(m.custo_total), 0),
    itens: lista.length,
    emFalta: lista.filter((m) => m.status !== 'DISTRIBUIDO' && n(m.qtd_disponivel) < n(m.qtd_necessaria)).length,
  };
}

/** Pendentes primeiro (o mais antigo à frente); depois aprovados, atendidos e rejeitados, o mais recente primeiro. */
export function ordenarPedidosMaterial<T extends PedidoMaterialEcra>(lista: readonly T[]): T[] {
  const fase = (s: string | null | undefined) => (s === 'PENDENTE' ? 0 : s === 'APROVADO' ? 1 : 2);
  return [...lista].sort((a, b) => {
    const f = fase(a.status) - fase(b.status);
    if (f !== 0) return f;
    const c = (a.data ?? '').localeCompare(b.data ?? '');
    return fase(a.status) === 0 ? c : -c;
  });
}

export function resumoDePedidosMaterial(lista: readonly PedidoMaterialEcra[]): { pendentes: number; aprovados: number; atendidos: number; rejeitados: number } {
  const n = (e: string) => lista.filter((p) => p.status === e).length;
  return { pendentes: n('PENDENTE'), aprovados: n('APROVADO'), atendidos: n('ATENDIDO'), rejeitados: n('REJEITADO') };
}
