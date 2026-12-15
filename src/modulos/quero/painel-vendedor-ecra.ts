/** Regras puras do painel do vendedor (réplica de PainelVendedor.jsx): o servidor limita o que cada pessoa vê; isto só resume o que veio. */
export const ETAPAS_ABERTAS = ['PROSPECCAO', 'QUALIFICACAO', 'PROPOSTA', 'NEGOCIACAO'] as const;

export type OportunidadeEcra = { id: string; titulo?: string; etapa?: string; proxima_acao?: string | null; proxima_data?: string | null };
export type PedidoEcra = { id: string; numero?: string; status?: string; criado_em?: string | null };

/** Data (AAAA-MM-DD) de Luanda para uma data/hora. */
export function dataLuanda(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(d);
}

/** Oportunidades em etapa aberta, a mais urgente primeiro (sem data no fim), no máximo `limite`. */
export function proximasAcoes(ops: readonly OportunidadeEcra[], limite = 5): OportunidadeEcra[] {
  return ops
    .filter((o) => (ETAPAS_ABERTAS as readonly string[]).includes(String(o.etapa)))
    .sort((a, b) => (a.proxima_data || '9999').localeCompare(b.proxima_data || '9999'))
    .slice(0, limite);
}

/** Ações em atraso: etapa aberta com data da próxima ação anterior a hoje (hoje não conta como atraso). */
export function acoesAtrasadas(ops: readonly OportunidadeEcra[], hoje: string): number {
  return ops.filter((o) => (ETAPAS_ABERTAS as readonly string[]).includes(String(o.etapa)) && !!o.proxima_data && String(o.proxima_data) < hoje).length;
}

/** Pedidos por situação (rascunho = em preparação, enviado = a aguardar aprovação). */
export function contarPedidos(pedidos: readonly PedidoEcra[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const p of pedidos) c[String(p.status ?? '')] = (c[String(p.status ?? '')] ?? 0) + 1;
  return c;
}
