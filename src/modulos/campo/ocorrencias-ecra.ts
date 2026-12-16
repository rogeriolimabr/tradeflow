/** Regras puras do ecrã das ocorrências do campo: só leitura, ordena e resume. */

export type OcorrenciaEcra = { id: string; titulo?: string | null; tipo?: string | null; prioridade?: string | null; status?: string | null; status_prazo?: string | null; prazo?: string | null; loja_nome?: string | null; responsavel_nome?: string | null; responsavel_id?: string | null; data_ocorrencia?: string | null };

const FECHADAS = ['ENCERRADA', 'DUPLICADA'];
const PESO_PRIORIDADE: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
const PESO_PRAZO: Record<string, number> = { VENCIDO: 0, PROXIMO_VENCIMENTO: 1, NO_PRAZO: 2 };

export const estaAberta = (o: OcorrenciaEcra): boolean => !FECHADAS.includes(o.status ?? '');

/** Abertas primeiro (vencidas, depois perto de vencer, depois prioridade); fechadas no fim, a mais recente à frente. */
export function ordenarOcorrencias<T extends OcorrenciaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const aa = estaAberta(a); const ab = estaAberta(b);
    if (aa !== ab) return aa ? -1 : 1;
    if (aa) {
      const pa = PESO_PRAZO[a.status_prazo ?? ''] ?? 2; const pb = PESO_PRAZO[b.status_prazo ?? ''] ?? 2;
      if (pa !== pb) return pa - pb;
      const ra = PESO_PRIORIDADE[a.prioridade ?? ''] ?? 2; const rb = PESO_PRIORIDADE[b.prioridade ?? ''] ?? 2;
      if (ra !== rb) return ra - rb;
    }
    return (b.data_ocorrencia ?? '').localeCompare(a.data_ocorrencia ?? '');
  });
}

export function resumoDeOcorrencias(lista: readonly OcorrenciaEcra[]): { total: number; abertas: number; vencidas: number; criticas: number; semResponsavel: number } {
  const abertas = lista.filter(estaAberta);
  return {
    total: lista.length,
    abertas: abertas.length,
    vencidas: abertas.filter((x) => x.status_prazo === 'VENCIDO').length,
    criticas: abertas.filter((x) => x.prioridade === 'CRITICA').length,
    semResponsavel: abertas.filter((x) => !x.responsavel_id && !x.responsavel_nome).length,
  };
}
