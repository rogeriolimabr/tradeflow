/** Regras puras do ecrã de metas comerciais (o servidor apura; isto só orienta a apresentação). */
export type LinhaMetaEcra = { user_id: string; resultado: number; cumprimento_percent: number | null; meta: { valor_meta: number } | null };

/** Largura da barra de progresso: entre 0 e 100, nunca negativa (cancelamentos) nem acima da meta; sem meta, sem barra. */
export function larguraBarra(percent: number | null): number {
  if (percent === null || !Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, Math.round(percent)));
}

/** Texto do cumprimento: percentagem com 1 casa, ou aviso quando não há meta ativa no mês. */
export function textoCumprimento(l: LinhaMetaEcra): string {
  if (!l.meta || l.cumprimento_percent === null) return 'Sem meta ativa';
  return `${l.cumprimento_percent.toLocaleString('pt-PT', { minimumFractionDigits: 0, maximumFractionDigits: 1 })}% da meta`;
}

/** Mês anterior e seguinte (AAAA-MM) para navegar no ecrã. */
export function mesVizinho(mes: string, passo: 1 | -1): string {
  const [a, m] = mes.split('-').map(Number);
  const t = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1 + passo, 1));
  return t.toISOString().slice(0, 7);
}
