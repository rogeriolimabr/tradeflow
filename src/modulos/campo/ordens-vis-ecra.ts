/** Regras puras do ecrã de Ordens de visibilidade (o servidor decide quem conclui e carimba a hora; isto só ordena e resume). */

export type OrdemVisEcra = { id: string; loja_id?: string | null; tipo_trabalho?: string | null; material?: string | null; quantidade?: number | null; prazo?: string | null; estado?: string | null; motivo?: string | null };

export const ROTULO_TIPO_TRABALHO: Record<string, string> = { APLICAR: 'Aplicar', SUBSTITUIR: 'Substituir', REPARAR: 'Reparar', REMOVER: 'Remover', MEDIR: 'Medir' };
export const ROTULO_ESTADO_ORDEM: Record<string, string> = { PENDENTE: 'Pendente', FEITA: 'Feita', NAO_FEITA: 'Não feita' };

const pendente = (o: OrdemVisEcra) => (o.estado ?? 'PENDENTE') === 'PENDENTE';

/** Uma ordem pendente está em atraso quando o prazo (AAAA-MM-DD) é anterior a `hoje`. */
export function emAtraso(o: OrdemVisEcra, hoje: string): boolean {
  return pendente(o) && Boolean(o.prazo) && String(o.prazo) < hoje;
}

/** Pendentes primeiro, prazo mais próximo à frente (sem prazo no fim); as já tratadas a seguir. */
export function ordenarOrdensVis<T extends OrdemVisEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const p = Number(!pendente(a)) - Number(!pendente(b));
    if (p !== 0) return p;
    if (!a.prazo !== !b.prazo) return a.prazo ? -1 : 1;
    return (a.prazo ?? '').localeCompare(b.prazo ?? '');
  });
}

export function resumoDeOrdensVis(lista: readonly OrdemVisEcra[], hoje: string): { pendentes: number; emAtraso: number; feitas: number; naoFeitas: number } {
  return {
    pendentes: lista.filter(pendente).length,
    emAtraso: lista.filter((o) => emAtraso(o, hoje)).length,
    feitas: lista.filter((o) => o.estado === 'FEITA').length,
    naoFeitas: lista.filter((o) => o.estado === 'NAO_FEITA').length,
  };
}
