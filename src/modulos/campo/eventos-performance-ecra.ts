/** Regras puras do ecrã de Eventos de performance (pontos do campo; o servidor decide quem vê e fixa os pontos; isto só ordena e soma). */

export type EventoPerformanceEcra = { id: string; pessoa_nome?: string | null; tipo?: string | null; pontos?: number | null; motivo?: string | null; data_hora?: string | null };

/** Mais recentes primeiro. */
export function ordenarEventosPerformance<T extends EventoPerformanceEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

/** Total de pontos por pessoa (pontos não numéricos contam 0); quem tem mais primeiro. */
export function pontosPorPessoa(lista: readonly EventoPerformanceEcra[]): { pessoa: string; pontos: number; eventos: number }[] {
  const mapa = new Map<string, { pontos: number; eventos: number }>();
  for (const e of lista) {
    const nome = (e.pessoa_nome ?? '').trim() || 'Sem nome';
    const p = Number(e.pontos);
    const t = mapa.get(nome) ?? { pontos: 0, eventos: 0 };
    mapa.set(nome, { pontos: t.pontos + (Number.isFinite(p) ? p : 0), eventos: t.eventos + 1 });
  }
  return [...mapa.entries()].map(([pessoa, t]) => ({ pessoa, ...t })).sort((a, b) => b.pontos - a.pontos || a.pessoa.localeCompare(b.pessoa, 'pt'));
}
