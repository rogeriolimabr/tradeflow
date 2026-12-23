// Regras puras do destaque diário (réplica de destaqueDiarioCampo do Base44). Não lê nem grava nada.

export const PONTOS_DESTAQUE = 10;
export const TIPOS_DESTAQUE = ['PROMOTORA', 'LOJA'] as const;
export type TipoDestaque = (typeof TIPOS_DESTAQUE)[number];

/** Pontos do destaque: o pedido, inteiro entre 1 e 1000; vazio, zero ou inválido volta aos 10 de origem. */
// tipo-unknown: valor vindo do pedido, convertido e validado aqui
export function pontosDoDestaque(pedido: unknown): number {
  const n = Math.trunc(Number(pedido));
  if (!Number.isFinite(n) || n <= 0) return PONTOS_DESTAQUE;
  return Math.min(n, 1000);
}

/** Erros por campo: motivo sempre; PROMOTORA exige a pessoa e não pode ser quem destaca; LOJA exige o nome da loja. */
export function errosDestaque(o: { tipo: string; motivo: string; pessoaId: string; lojaNome: string; quemDestacaId: string | null }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!(TIPOS_DESTAQUE as readonly string[]).includes(o.tipo)) erros.tipo = 'Escolha promotora ou loja.';
  if (!o.motivo.trim()) erros.motivo = 'Indique o motivo do destaque.';
  if (o.tipo === 'LOJA') {
    if (!o.lojaNome.trim()) erros.loja_nome = 'Indique a loja a destacar.';
  } else if (!o.pessoaId.trim()) erros.colaborador_id = 'Indique a pessoa a destacar.';
  else if (o.quemDestacaId && o.pessoaId === o.quemDestacaId) erros.colaborador_id = 'Não pode destacar-se a si próprio.';
  return erros;
}

export type EventoDestaque = { colaborador_id: string; pontos: number };
export type LancamentoDestaque = { colaborador_id: string; tipo: 'DESTAQUE_DIA' | 'ESTORNO_DESTAQUE_DIA'; pontos: number; chave: string };

/**
 * Lançamentos que acertam o ranking com o destaque atual. Os eventos são imutáveis, por isso acerta-se por acréscimo:
 * `desejado` é quem deve ficar com os pontos (vazio se o destaque é de loja ou sem pontos); `existentes` são os eventos já lançados
 * para este destaque. Cada pessoa cujo total difere do desejado recebe a diferença (estorno se negativa). O 1.º lançamento
 * usa a chave `DESTAQUE:<id>` (como sempre); os seguintes `DESTAQUE:<id>:<n>`, únicas por contagem. Já acertado = nada a lançar.
 */
export function lancamentosDoDestaque(id: string, desejado: EventoDestaque | null, existentes: readonly EventoDestaque[]): LancamentoDestaque[] {
  const total = new Map<string, number>();
  for (const e of existentes) total.set(e.colaborador_id, (total.get(e.colaborador_id) ?? 0) + e.pontos);
  const alvo = new Map<string, number>(desejado && desejado.pontos > 0 ? [[desejado.colaborador_id, desejado.pontos]] : []);
  const saida: LancamentoDestaque[] = [];
  for (const pessoa of new Set([...total.keys(), ...alvo.keys()])) {
    const delta = (alvo.get(pessoa) ?? 0) - (total.get(pessoa) ?? 0);
    if (delta === 0) continue;
    const n = existentes.length + saida.length;
    saida.push({ colaborador_id: pessoa, tipo: delta > 0 ? 'DESTAQUE_DIA' : 'ESTORNO_DESTAQUE_DIA', pontos: delta, chave: n === 0 ? `DESTAQUE:${id}` : `DESTAQUE:${id}:${n}`.slice(0, 220) });
  }
  return saida;
}
