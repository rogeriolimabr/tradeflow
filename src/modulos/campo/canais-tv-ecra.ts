/** Regras puras do ecrã de Canais da TV (só leitura; ativos primeiro, depois a ordem definida e o nome). */

export type CanalTvEcra = { id: string; nome?: string | null; acao_nome?: string | null; ordem?: number | null; ativo?: boolean | number | null; institucional?: boolean | number | null; card_melhor_mes?: boolean | number | null };

export function canalAtivo(c: CanalTvEcra): boolean {
  return c.ativo !== false && c.ativo !== 0;
}

export function ordenarCanaisTv<T extends CanalTvEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(!canalAtivo(a)) - Number(!canalAtivo(b))
    || (a.ordem ?? 0) - (b.ordem ?? 0)
    || String(a.nome ?? '').localeCompare(String(b.nome ?? ''), 'pt'));
}

export function resumoDeCanaisTv(lista: readonly CanalTvEcra[]): { total: number; ativos: number; institucionais: number } {
  return { total: lista.length, ativos: lista.filter(canalAtivo).length, institucionais: lista.filter((c) => c.institucional === true || c.institucional === 1).length };
}
