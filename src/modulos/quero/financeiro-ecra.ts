/** Regras puras do ecrã Financeiro (réplica de Financeiro.jsx): resume o que o servidor devolveu; nada é decidido aqui. */
export type PagamentoEcra = { id: string; status?: string; valor?: number | string | null };
export type ReembolsoEcra = { id: string; status?: string; valor?: number | string | null };
export type DespesaEcra = { id: string; data?: string | null; valor?: number | string | null };

const kz = (v: number | string | null | undefined): number => Math.max(0, Math.trunc(Number(v) || 0));

/** Soma em Kz inteiros dos itens com um dos estados dados (estado ausente não conta). */
function somar(itens: readonly { status?: string; valor?: number | string | null }[], estados: readonly string[]): { n: number; kz: number } {
  const ok = itens.filter((i) => estados.includes(String(i.status ?? '')));
  return { n: ok.length, kz: ok.reduce((s, i) => s + kz(i.valor), 0) };
}

export interface ResumoFinanceiro {
  pagamentosPorValidar: { n: number; kz: number };
  recebidoValidado: { n: number; kz: number };
  reembolsosPorAutorizar: { n: number; kz: number };
  reembolsosPorPagar: { n: number; kz: number };
  reembolsosPagos: { n: number; kz: number };
}

/** Pagamentos e reembolsos por situação (estornados e anulados ficam de fora de tudo). */
export function resumoFinanceiro(pagamentos: readonly PagamentoEcra[], reembolsos: readonly ReembolsoEcra[]): ResumoFinanceiro {
  return {
    pagamentosPorValidar: somar(pagamentos, ['REGISTADO']),
    recebidoValidado: somar(pagamentos, ['VALIDADO']),
    reembolsosPorAutorizar: somar(reembolsos, ['SOLICITADO']),
    reembolsosPorPagar: somar(reembolsos, ['AUTORIZADO']),
    reembolsosPagos: somar(reembolsos, ['CONFIRMADO']),
  };
}

/** Despesas do mês (AAAA-MM) em Kz inteiros; sem data válida não conta. */
export function despesasDoMes(despesas: readonly DespesaEcra[], mes: string): { n: number; kz: number } {
  const doMes = despesas.filter((d) => String(d.data ?? '').slice(0, 7) === mes);
  return { n: doMes.length, kz: doMes.reduce((s, d) => s + kz(d.valor), 0) };
}

/** Mês (AAAA-MM) de Luanda para uma data/hora. */
export function mesLuanda(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(d).slice(0, 7);
}

/** Kz inteiros com separador de milhares, sem decimais. */
export function formatarKz(v: number): string {
  return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(Math.trunc(v))} Kz`;
}
