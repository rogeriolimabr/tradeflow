/** Regras puras do ecrã de Despesas das ações (o servidor soma na ação; isto só agrupa e resume, em Kz inteiros). */

export type DespesaEcra = { id: string; acao_id?: string | null; categoria?: string | null; descricao_item?: string | null; valor_planejado?: number | null; valor_realizado?: number | null; data?: string | null };

export type TotaisDespesa = { planeado: number; realizado: number; diferenca: number };

const kz = (n: number | null | undefined) => (Number.isFinite(Number(n)) ? Math.max(0, Math.trunc(Number(n))) : 0);

/** Diferença = realizado − planeado (positivo = gastou mais do que o previsto). */
export function totaisDeDespesas(registos: readonly DespesaEcra[]): TotaisDespesa {
  const planeado = registos.reduce((s, d) => s + kz(d.valor_planejado), 0);
  const realizado = registos.reduce((s, d) => s + kz(d.valor_realizado), 0);
  return { planeado, realizado, diferenca: realizado - planeado };
}

/** Uma linha por ação (mais gasto primeiro); `nomeDaAcao` traduz o id, sem nome fica o próprio id. */
export function despesasPorAcao(registos: readonly DespesaEcra[], nomeDaAcao: (id: string) => string | null | undefined = () => null) {
  const mapa = new Map<string, DespesaEcra[]>();
  for (const d of registos) { const id = String(d.acao_id ?? ''); mapa.set(id, [...(mapa.get(id) ?? []), d]); }
  return [...mapa.entries()]
    .map(([acaoId, itens]) => ({ acaoId, nome: nomeDaAcao(acaoId) || acaoId || 'Sem ação', itens: [...itens].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '')), ...totaisDeDespesas(itens) }))
    .sort((a, b) => b.realizado - a.realizado || a.nome.localeCompare(b.nome));
}
