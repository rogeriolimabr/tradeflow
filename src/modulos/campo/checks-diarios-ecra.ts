/** Regras puras do ecrã dos checks diários (ficha por visita): só leitura, ordena e resume. */

export type CheckDiarioEcra = { id: string; data?: string | null; loja_nome?: string | null; loja_id?: string | null; colaborador_nome?: string | null; status_geral?: string | null; score_visita?: number | null; rupturas?: number | null; loja_perfeita?: boolean | number | null; loja_fechada?: boolean | number | null; foto_pendente_supervisor?: boolean | number | null };

const sim = (v: boolean | number | null | undefined): boolean => v === true || v === 1;
const PESO: Record<string, number> = { PENDENTE: 0, TRANSCRITO: 1, CONCLUIDO: 2, LOJA_FECHADA: 3 };

/** Pendentes e transcritos (por validar) primeiro; dentro de cada estado o dia mais recente à frente. */
export function ordenarChecksDiarios<T extends CheckDiarioEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const pa = PESO[a.status_geral ?? ''] ?? 0; const pb = PESO[b.status_geral ?? ''] ?? 0;
    if (pa !== pb) return pa - pb;
    return (b.data ?? '').localeCompare(a.data ?? '');
  });
}

/** Semáforo do score da visita (réplica do Base44: ≥ 80 verde, ≥ 50 amarelo, abaixo vermelho); sem score = sem cor. */
export function semaforoDoScore(score: number | null | undefined): 'verde' | 'amarelo' | 'vermelho' | null {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return null;
  const s = Number(score);
  return s >= 80 ? 'verde' : s >= 50 ? 'amarelo' : 'vermelho';
}

export function resumoDeChecksDiarios(lista: readonly CheckDiarioEcra[]): { total: number; concluidos: number; porValidar: number; lojasFechadas: number; lojasPerfeitas: number; fotosPendentes: number; rupturas: number; scoreMedio: number | null } {
  const comScore = lista.filter((x) => x.score_visita !== null && x.score_visita !== undefined && !Number.isNaN(Number(x.score_visita)));
  const soma = comScore.reduce((s, x) => s + Number(x.score_visita), 0);
  return {
    total: lista.length,
    concluidos: lista.filter((x) => x.status_geral === 'CONCLUIDO').length,
    porValidar: lista.filter((x) => x.status_geral === 'PENDENTE' || x.status_geral === 'TRANSCRITO').length,
    lojasFechadas: lista.filter((x) => x.status_geral === 'LOJA_FECHADA' || sim(x.loja_fechada)).length,
    lojasPerfeitas: lista.filter((x) => sim(x.loja_perfeita)).length,
    fotosPendentes: lista.filter((x) => sim(x.foto_pendente_supervisor)).length,
    rupturas: lista.reduce((s, x) => s + (Number(x.rupturas) || 0), 0),
    scoreMedio: comScore.length ? Math.round(soma / comScore.length) : null,
  };
}
