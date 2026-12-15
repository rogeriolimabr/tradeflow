/** Regras puras do ecrã de Exposições de guias (só leitura; o servidor aplica o limite de 2 automáticas por semana e item). */

export type ExposicaoGuiaEcra = { id: string; item_id?: string | null; item_titulo?: string | null; origem?: string | null; semana_iso?: string | null; data_hora?: string | null; email?: string | null };

export const ROTULO_ORIGEM_EXPOSICAO: Record<string, string> = { AUTO: 'Automática', MANUAL: 'Aberta pelo menu', SUPORTE: 'Indicada pelo suporte' };

/** Mais recente primeiro. */
export function ordenarExposicoesGuia<T extends ExposicaoGuiaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

/** Total por item, do mais visto para o menos visto; só as automáticas contam para o limite semanal. */
export function totalPorItemGuia(lista: readonly ExposicaoGuiaEcra[]): { item_id: string; titulo: string; total: number; automaticas: number }[] {
  const mapa = new Map<string, { item_id: string; titulo: string; total: number; automaticas: number }>();
  for (const e of lista) {
    const id = String(e.item_id ?? '');
    if (!id) continue;
    const x = mapa.get(id) ?? { item_id: id, titulo: String(e.item_titulo || id), total: 0, automaticas: 0 };
    x.total += 1;
    if ((e.origem ?? 'AUTO') === 'AUTO') x.automaticas += 1;
    mapa.set(id, x);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total || a.titulo.localeCompare(b.titulo, 'pt'));
}
