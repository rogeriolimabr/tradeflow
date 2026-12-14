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
