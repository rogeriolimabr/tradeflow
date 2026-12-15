/** Regras puras do ecrã de Observações do campo (o servidor decide quem vê e o que o cliente vê; isto só ordena e resume). */

export type ObservacaoEcra = { id: string; acao_nome?: string | null; tipo?: string | null; data?: string | null; texto?: string | null; autor_nome?: string | null; colaborador_nome?: string | null; loja_nome?: string | null; visivel_cliente?: boolean | null; data_hora?: string | null };

/** Mais recentes primeiro (dia e hora de registo). */
export function ordenarObservacoes<T extends ObservacaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export function resumoDeObservacoes(lista: readonly ObservacaoEcra[]): { total: number; visiveisAoCliente: number; internas: number } {
  const v = lista.filter((o) => o.visivel_cliente === true).length;
  return { total: lista.length, visiveisAoCliente: v, internas: lista.length - v };
}
