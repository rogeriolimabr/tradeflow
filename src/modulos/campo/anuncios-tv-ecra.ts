/** Regras puras do ecrã de gestão de Anúncios da TV (só leitura; em exibição primeiro, depois agendados, inativos e expirados). */

export type AnuncioTvGestaoEcra = {
  id: string; titulo?: string | null; tipo?: string | null; ativo?: boolean | null; destaque?: boolean | null;
  ordem?: number | null; exibe_de?: string | null; exibe_ate?: string | null;
};
export type EstadoAnuncioTv = 'EM_EXIBICAO' | 'AGENDADO' | 'EXPIRADO' | 'INATIVO';

/** `hoje` no formato AAAA-MM-DD; as datas do período são inclusivas. */
export function estadoDoAnuncioTv(a: AnuncioTvGestaoEcra, hoje: string): EstadoAnuncioTv {
  if (a.ativo === false) return 'INATIVO';
  if (a.exibe_de && hoje < a.exibe_de) return 'AGENDADO';
  if (a.exibe_ate && hoje > a.exibe_ate) return 'EXPIRADO';
  return 'EM_EXIBICAO';
}

const PESO: Record<EstadoAnuncioTv, number> = { EM_EXIBICAO: 0, AGENDADO: 1, INATIVO: 2, EXPIRADO: 3 };

export function ordenarAnunciosTvGestao<T extends AnuncioTvGestaoEcra>(lista: readonly T[], hoje: string): T[] {
  return [...lista].sort((a, b) =>
    PESO[estadoDoAnuncioTv(a, hoje)] - PESO[estadoDoAnuncioTv(b, hoje)]
    || Number(Boolean(b.destaque)) - Number(Boolean(a.destaque))
    || Number(a.ordem ?? 0) - Number(b.ordem ?? 0));
}

export function resumoDeAnunciosTvGestao(lista: readonly AnuncioTvGestaoEcra[], hoje: string): Record<EstadoAnuncioTv, number> & { total: number } {
  const r = { total: lista.length, EM_EXIBICAO: 0, AGENDADO: 0, EXPIRADO: 0, INATIVO: 0 };
  for (const a of lista) r[estadoDoAnuncioTv(a, hoje)] += 1;
  return r;
}
