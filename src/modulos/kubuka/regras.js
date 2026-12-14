// Regras puras do KubuKa.
const SOMAM = new Set(['SALDO_ABERTURA', 'ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO']);

/** Efeito de um movimento no saldo (+ entra, − sai). */
/** Reservas não mexem no saldo físico (só no reservado: ver posicao-stock.ts). */
const SO_RESERVA = new Set(['RESERVA', 'RESERVA_LIBERACAO']);
export const sinal = (tipo) => (SO_RESERVA.has(tipo) ? 0 : SOMAM.has(tipo) ? 1 : -1);

/**
 * Saldo de um produto num local a partir do livro de movimentos (a mesma regra da vista kubuka_saldos):
 * sem contagem de abertura o saldo é DESCONHECIDO (null) — nunca se assume zero.
 */
export function saldo(movimentos) {
  if (!movimentos.some((m) => m.tipo === 'SALDO_ABERTURA')) return null;
  return movimentos.reduce((s, m) => s + sinal(m.tipo) * Number(m.quantidade), 0);
}

/** Próximo número sequencial com prefixo, ex.: E-2026-000123 (único por empresa). */
export function proximoNumero(prefixo, existentes, ano = new Date().getUTCFullYear()) {
  const base = `${prefixo}-${ano}-`;
  const max = existentes.filter((n) => String(n ?? '').startsWith(base)).reduce((m, n) => Math.max(m, Number(String(n).slice(base.length)) || 0), 0);
  return `${base}${String(max + 1).padStart(6, '0')}`;
}
