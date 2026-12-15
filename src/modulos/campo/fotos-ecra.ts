/** Regras puras do ecrã de Fotos da ação (o servidor decide quem vê e classifica; isto só ordena e resume). */

export type FotoEcra = { id: string; acao_nome?: string | null; ponto_nome?: string | null; promotora_nome?: string | null; tipo?: string | null; estado?: string | null; data_local?: string | null; hora_local?: string | null; referencia?: string | null; origem?: string | null };

const PESO: Record<string, number> = { POR_CLASSIFICAR: 0, FALHOU: 1, PENDENTE: 2, ENVIADA: 3 };

/** O que pede atenção primeiro (por classificar, falhadas, por enviar); dentro do estado, a mais recente. */
export function ordenarFotos<T extends FotoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (PESO[a.estado ?? ''] ?? 9) - (PESO[b.estado ?? ''] ?? 9)
    || `${b.data_local ?? ''} ${b.hora_local ?? ''}`.localeCompare(`${a.data_local ?? ''} ${a.hora_local ?? ''}`));
}

export function resumoDeFotos(lista: readonly FotoEcra[]): { porClassificar: number; falhadas: number; porEnviar: number; enviadas: number } {
  const n = (e: string) => lista.filter((f) => f.estado === e).length;
  return { porClassificar: n('POR_CLASSIFICAR'), falhadas: n('FALHOU'), porEnviar: n('PENDENTE'), enviadas: n('ENVIADA') };
}
