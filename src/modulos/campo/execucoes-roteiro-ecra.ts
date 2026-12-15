/** Regras puras do ecrã das execuções de roteiro (passos executados pelas promotoras): só leitura, ordena e resume. */

export type ExecucaoRoteiroEcra = { id: string; roteiro_titulo?: string | null; pessoa_nome?: string | null; concluido?: boolean | number | null; pontos_ganhos?: number | null; concluido_em?: string | null; iniciado_em?: string | null; corrigido?: boolean | number | null; origem?: string | null };

const sim = (v: boolean | number | null | undefined): boolean => v === true || v === 1;

/** Por concluir primeiro (mais antigos à frente); depois os concluídos, o mais recente à frente. */
export function ordenarExecucoes<T extends ExecucaoRoteiroEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const ca = sim(a.concluido); const cb = sim(b.concluido);
    if (ca !== cb) return Number(ca) - Number(cb);
    return ca ? (b.concluido_em ?? '').localeCompare(a.concluido_em ?? '') : (a.iniciado_em ?? '').localeCompare(b.iniciado_em ?? '');
  });
}

export function resumoDeExecucoes(lista: readonly ExecucaoRoteiroEcra[]): { total: number; concluidas: number; porConcluir: number; corrigidas: number; pontos: number } {
  const concluidas = lista.filter((x) => sim(x.concluido));
  return { total: lista.length, concluidas: concluidas.length, porConcluir: lista.length - concluidas.length, corrigidas: lista.filter((x) => sim(x.corrigido)).length, pontos: concluidas.reduce((s, x) => s + (Number(x.pontos_ganhos) || 0), 0) };
}
