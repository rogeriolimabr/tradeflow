// Regra pura (issues #478 e #487): quando o servidor devolve menos registos do que o total, o ecrã avisa que a lista é parcial.

/**
 * Texto do aviso, ou null quando a lista está completa (ou o total é desconhecido).
 * Sem `nomes`, a lista alimenta totais e resumos; com `nomes` (ex.: «lojas»), é uma lista auxiliar que só dá nomes; `consequencia` troca a frase final (ex.: um seletor que não mostra todas as opções).
 */
export function textoListaParcial(total: number | null | undefined, carregados: number | null | undefined, nomes?: string, consequencia?: string): string | null {
  if (typeof total !== 'number' || typeof carregados !== 'number') return null;
  if (!Number.isFinite(total) || !Number.isFinite(carregados)) return null;
  if (total <= carregados) return null;
  if (nomes) return `Só foram carregados ${carregados} de ${total} ${nomes}: ${consequencia ?? 'nalguns registos o nome pode faltar.'}`;
  return `A mostrar ${carregados} de ${total} registos: os totais abaixo contam só os carregados.`;
}
