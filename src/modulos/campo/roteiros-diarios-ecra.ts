/** Regras puras do ecrã dos roteiros diários: só leitura, ordena e resume. */

export type RoteiroDiarioEcra = { id: string; data?: string | null; colaborador_nome?: string | null; colaborador_id?: string | null; total_lojas?: number | null; lojas_visitadas?: number | null; status?: string | null };

const PESO: Record<string, number> = { em_andamento: 0, pendente: 1, concluido: 2 };

/** Em andamento primeiro, depois pendentes, depois concluídos; dentro de cada estado o dia mais recente à frente. */
export function ordenarRoteirosDiarios<T extends RoteiroDiarioEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const pa = PESO[a.status ?? ''] ?? 1; const pb = PESO[b.status ?? ''] ?? 1;
    if (pa !== pb) return pa - pb;
    return (b.data ?? '').localeCompare(a.data ?? '');
  });
}

/** Percentagem de lojas visitadas (0–100); sem lojas = 0. */
export function progressoDoRoteiro(r: RoteiroDiarioEcra): number {
  const total = Number(r.total_lojas) || 0;
  if (total <= 0) return 0;
  return Math.min(100, Math.round(((Number(r.lojas_visitadas) || 0) / total) * 100));
}

export function resumoDeRoteirosDiarios(lista: readonly RoteiroDiarioEcra[]): { total: number; emAndamento: number; pendentes: number; concluidos: number; lojasPrevistas: number; lojasVisitadas: number } {
  const conta = (s: string) => lista.filter((x) => x.status === s).length;
  return { total: lista.length, emAndamento: conta('em_andamento'), pendentes: conta('pendente'), concluidos: conta('concluido'), lojasPrevistas: lista.reduce((s, x) => s + (Number(x.total_lojas) || 0), 0), lojasVisitadas: lista.reduce((s, x) => s + (Number(x.lojas_visitadas) || 0), 0) };
}
