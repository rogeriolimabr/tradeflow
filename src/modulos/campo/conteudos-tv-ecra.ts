/** Regras puras do ecrã de gestão de Conteúdos da TV (só leitura; por aprovar primeiro, depois ativos, destaque e ordem). */

export type ConteudoTvGestaoEcra = {
  id: string; titulo?: string | null; categoria?: string | null; canal?: string | null; criado_por_nome?: string | null;
  ordem?: number | null; ativo?: boolean | null; destaque?: boolean | null; pendente_aprovacao?: boolean | null;
};

export function ordenarConteudosTvGestao<T extends ConteudoTvGestaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(Boolean(b.pendente_aprovacao)) - Number(Boolean(a.pendente_aprovacao))
    || Number(b.ativo !== false) - Number(a.ativo !== false)
    || Number(Boolean(b.destaque)) - Number(Boolean(a.destaque))
    || Number(a.ordem ?? 0) - Number(b.ordem ?? 0)
    || String(a.titulo ?? '').localeCompare(String(b.titulo ?? '')));
}

export function resumoDeConteudosTvGestao(lista: readonly ConteudoTvGestaoEcra[]): { total: number; porAprovar: number; ativos: number; destaques: number } {
  return {
    total: lista.length,
    porAprovar: lista.filter((c) => c.pendente_aprovacao).length,
    ativos: lista.filter((c) => c.ativo !== false && !c.pendente_aprovacao).length,
    destaques: lista.filter((c) => c.destaque).length,
  };
}
