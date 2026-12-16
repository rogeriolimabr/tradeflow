/** Regras puras do ecrã dos passos do roteiro das ações: só leitura, agrupa por ação e ordena por fase e ordem. */

export type PassoRoteiroEcra = { id: string; acao_id?: string | null; titulo?: string | null; fase?: string | null; ordem?: number | null; pontos?: number | null; obrigatorio?: boolean | null; evidencia_obrigatoria?: boolean | null };

const PESO_FASE: Record<string, number> = { antes: 0, durante: 1, depois: 2 };

export function ordenarPassos<T extends PassoRoteiroEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (PESO_FASE[a.fase ?? ''] ?? 1) - (PESO_FASE[b.fase ?? ''] ?? 1) || Number(a.ordem ?? 0) - Number(b.ordem ?? 0) || (a.titulo ?? '').localeCompare(b.titulo ?? '', 'pt'));
}

/** Uma linha por ação (a com mais passos primeiro); `nomeDaAcao` traduz o id, sem nome fica o próprio id. */
export function passosPorAcao<T extends PassoRoteiroEcra>(lista: readonly T[], nomeDaAcao: (id: string) => string | null | undefined = () => null) {
  const mapa = new Map<string, T[]>();
  for (const p of lista) { const id = String(p.acao_id ?? ''); mapa.set(id, [...(mapa.get(id) ?? []), p]); }
  return [...mapa.entries()]
    .map(([acaoId, itens]) => ({ acaoId, nome: nomeDaAcao(acaoId) || acaoId || 'Sem ação', itens: ordenarPassos(itens), pontos: itens.reduce((s, i) => s + Math.max(0, Number(i.pontos ?? 0)), 0) }))
    .sort((a, b) => b.itens.length - a.itens.length || a.nome.localeCompare(b.nome, 'pt'));
}

export function resumoDePassos(lista: readonly PassoRoteiroEcra[]): { total: number; acoes: number; obrigatorios: number; comEvidencia: number; pontos: number } {
  return {
    total: lista.length,
    acoes: new Set(lista.map((p) => String(p.acao_id ?? ''))).size,
    obrigatorios: lista.filter((p) => p.obrigatorio === true).length,
    comEvidencia: lista.filter((p) => p.evidencia_obrigatoria === true).length,
    pontos: lista.reduce((s, p) => s + Math.max(0, Number(p.pontos ?? 0)), 0),
  };
}
