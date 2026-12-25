// Regra pura (issue #478): quando o servidor devolve menos registos do que o total, o ecrã avisa que os números são parciais.

/** Texto do aviso, ou null quando a lista está completa (ou o total é desconhecido). */
export function textoListaParcial(total: number | null | undefined, carregados: number | null | undefined): string | null {
  if (typeof total !== 'number' || typeof carregados !== 'number') return null;
  if (!Number.isFinite(total) || !Number.isFinite(carregados)) return null;
  if (total <= carregados) return null;
  return `A mostrar ${carregados} de ${total} registos: os totais abaixo contam só os carregados.`;
}
