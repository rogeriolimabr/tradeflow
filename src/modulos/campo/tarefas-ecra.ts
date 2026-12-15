/** Regras puras do ecrã de Tarefas e pedidos de material do campo (o servidor decide o que cada pessoa vê; isto só agrupa e resume para mostrar). */

export type TarefaEcra = { id: string; tarefa: string; status: string; data?: string | null; prazo?: string | null; colaborador_nome?: string | null; origem?: string | null };
export type PedidoMaterialEcra = { id: string; material_nome: string; status: string; data?: string | null; quantidade?: number | null; unidade?: string | null; colaborador_nome?: string | null; acao_nome?: string | null };

export const ROTULO_ORIGEM_TAREFA: Record<string, string> = { MANUAL: 'Própria', ATRIBUIDA: 'Atribuída', PEDIDO_DONO: 'Pedido do dono' };
export const ROTULO_ESTADO_PEDIDO: Record<string, string> = { PENDENTE: 'Pendente', APROVADO: 'Aprovado', REJEITADO: 'Rejeitado', ATENDIDO: 'Atendido' };

/** Pendentes primeiro, depois por dia (mais antigo primeiro, as que têm prazo antes), nome da tarefa por último; concluídas no fim. */
export function ordenarTarefas<T extends TarefaEcra>(tarefas: readonly T[]): T[] {
  const peso = (t: TarefaEcra) => (t.status === 'PENDENTE' ? 0 : 1);
  return [...tarefas].sort((a, b) =>
    peso(a) - peso(b) || (a.data ?? '9999').localeCompare(b.data ?? '9999') || (a.prazo ?? '99:99').localeCompare(b.prazo ?? '99:99') || a.tarefa.localeCompare(b.tarefa, 'pt'));
}

export function resumoDeTarefas(tarefas: readonly TarefaEcra[]): { pendentes: number; concluidas: number } {
  const pendentes = tarefas.filter((t) => t.status === 'PENDENTE').length;
  return { pendentes, concluidas: tarefas.length - pendentes };
}

/** Pedidos por decidir primeiro (pendentes), depois aprovados por atender; decididos no fim; dentro do grupo, o mais recente primeiro. */
export function ordenarPedidos<T extends PedidoMaterialEcra>(pedidos: readonly T[]): T[] {
  const peso = (p: PedidoMaterialEcra) => (p.status === 'PENDENTE' ? 0 : p.status === 'APROVADO' ? 1 : 2);
  return [...pedidos].sort((a, b) => peso(a) - peso(b) || (b.data ?? '').localeCompare(a.data ?? '') || a.material_nome.localeCompare(b.material_nome, 'pt'));
}

export function resumoDePedidos(pedidos: readonly PedidoMaterialEcra[]): { porDecidir: number; porAtender: number } {
  return { porDecidir: pedidos.filter((p) => p.status === 'PENDENTE').length, porAtender: pedidos.filter((p) => p.status === 'APROVADO').length };
}

/** «3 un» — a unidade só aparece se existir; sem quantidade válida devolve «—». */
export function quantidadeComUnidade(p: Pick<PedidoMaterialEcra, 'quantidade' | 'unidade'>): string {
  if (typeof p.quantidade !== 'number' || !Number.isFinite(p.quantidade)) return '—';
  return `${p.quantidade}${p.unidade?.trim() ? ` ${p.unidade.trim()}` : ''}`;
}
