/** Regras puras do ecrã de Sessões da TV (só leitura; ativas primeiro, depois a entrada mais recente). */

export type SessaoTvEcra = { id: string; user_nome?: string | null; canal?: string | null; entrou_em?: string | null; status?: string | null; duracao_segundos?: number | null };

export function ordenarSessoesTv<T extends SessaoTvEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(a.status === 'ENCERRADA') - Number(b.status === 'ENCERRADA') || (b.entrou_em ?? '').localeCompare(a.entrou_em ?? ''));
}

/** «45 s», «12 min» ou «1 h 05 min»; sem duração é «—». */
export function textoDuracaoTv(segundos: number | null | undefined): string {
  const s = Math.trunc(Number(segundos));
  if (!Number.isFinite(s) || s <= 0) return '—';
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

export function resumoDeSessoesTv(lista: readonly SessaoTvEcra[]): { total: number; ativas: number; segundosVistos: number } {
  return {
    total: lista.length,
    ativas: lista.filter((s) => s.status !== 'ENCERRADA').length,
    segundosVistos: lista.reduce((t, s) => t + (Number.isFinite(Number(s.duracao_segundos)) ? Math.max(0, Math.trunc(Number(s.duracao_segundos))) : 0), 0),
  };
}
