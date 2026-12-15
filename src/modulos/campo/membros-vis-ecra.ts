/** Regras puras do ecrã de Membros da visibilidade (quem pode executar visitas); só o servidor concede e revoga. */

export type MembroVisEcra = { id: string; usuario_id?: string | null; papel?: string | null; ativo?: boolean | null; concedido_em?: string | null };

/** Ativos primeiro; depois o mais recentemente concedido. */
export function ordenarMembrosVis<T extends MembroVisEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (a.ativo === false ? 1 : 0) - (b.ativo === false ? 1 : 0) || (b.concedido_em ?? '').localeCompare(a.concedido_em ?? ''));
}

export function resumoDeMembrosVis(lista: readonly MembroVisEcra[]): { total: number; ativos: number; revogados: number } {
  const ativos = lista.filter((m) => m.ativo !== false).length;
  return { total: lista.length, ativos, revogados: lista.length - ativos };
}
