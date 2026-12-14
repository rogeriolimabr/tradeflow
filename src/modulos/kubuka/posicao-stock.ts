import { z } from 'zod';

/**
 * Posição de stock (réplica de mapearEfeitoStock/oliveStockOperacional do Base44), só regras puras:
 * quantidade sempre positiva, o tipo do movimento dá o sentido. disponível = físico − reservado.
 * A abertura vive em `produtos.saldo_abertura_un` e nunca se conta como movimento (para não contar duas vezes);
 * sem abertura o saldo é desconhecido (null), nunca zero.
 */

export const TIPOS_ENTRADA_FISICA = ['ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO'] as const;
export const TIPOS_SAIDA_FISICA = ['SAIDA', 'SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA'] as const;
export const TIPOS_RESERVA = ['RESERVA', 'RESERVA_LIBERACAO'] as const;

const movimentoSchema = z.object({ tipo: z.string(), quantidade: z.number().positive() });
export type MovimentoPosicao = z.input<typeof movimentoSchema>;
export type PosicaoStock = { fisico: number; reservado: number; disponivel: number };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Efeito de um movimento no físico e no reservado; tipo desconhecido (ex.: SALDO_ABERTURA) não tem efeito. */
export function efeitoMovimento(tipo: string, quantidade: number): { fisico: number; reservado: number } {
  if ((TIPOS_ENTRADA_FISICA as readonly string[]).includes(tipo)) return { fisico: quantidade, reservado: 0 };
  if ((TIPOS_SAIDA_FISICA as readonly string[]).includes(tipo)) return { fisico: -quantidade, reservado: 0 };
  if (tipo === 'RESERVA') return { fisico: 0, reservado: quantidade };
  if (tipo === 'RESERVA_LIBERACAO') return { fisico: 0, reservado: -quantidade };
  return { fisico: 0, reservado: 0 };
}

/** Saldo oficial do produto num ambiente: abertura + movimentos. Sem abertura → null (desconhecido). */
export function posicaoStock(abertura: number | null | undefined, movimentos: MovimentoPosicao[]): PosicaoStock | null {
  if (abertura === null || abertura === undefined) return null;
  let fisico = abertura;
  let reservado = 0;
  for (const bruto of movimentos) {
    const m = movimentoSchema.parse(bruto);
    const e = efeitoMovimento(m.tipo, m.quantidade);
    fisico += e.fisico;
    reservado += e.reservado;
  }
  return { fisico: r2(fisico), reservado: r2(reservado), disponivel: r2(fisico - reservado) };
}

/** Reservar (aprovar pedido): só até ao disponível; saldo desconhecido não deixa reservar. */
export function reservaPermitida(posicao: PosicaoStock | null, quantidade: number): { ok: true } | { ok: false; motivo: string } {
  if (!(quantidade > 0)) return { ok: false, motivo: 'Quantidade inválida.' };
  if (posicao === null) return { ok: false, motivo: 'Sem contagem de abertura: saldo desconhecido.' };
  if (posicao.disponivel < quantidade) return { ok: false, motivo: 'Saldo disponível insuficiente.' };
  return { ok: true };
}

/** Libertar reserva: nunca mais do que está reservado. */
export function libertacaoPermitida(posicao: PosicaoStock | null, quantidade: number): { ok: true } | { ok: false; motivo: string } {
  if (!(quantidade > 0)) return { ok: false, motivo: 'Quantidade inválida.' };
  if (posicao === null) return { ok: false, motivo: 'Sem contagem de abertura: saldo desconhecido.' };
  if (posicao.reservado < quantidade) return { ok: false, motivo: 'Não há tanto stock reservado para libertar.' };
  return { ok: true };
}

/**
 * Expedição: um efeito gera dois movimentos, a saída física e a libertação da reserva (mesma quantidade).
 * A expedição também só sai da reserva existente e do físico.
 */
export function movimentosExpedicao(posicao: PosicaoStock | null, quantidade: number):
  { ok: true; movimentos: { tipo: 'SAIDA_VENDA' | 'RESERVA_LIBERACAO'; quantidade: number }[] } | { ok: false; motivo: string } {
  const lib = libertacaoPermitida(posicao, quantidade);
  if (!lib.ok) return lib;
  if (posicao !== null && posicao.fisico < quantidade) return { ok: false, motivo: 'Saldo físico insuficiente.' };
  return { ok: true, movimentos: [{ tipo: 'SAIDA_VENDA', quantidade }, { tipo: 'RESERVA_LIBERACAO', quantidade }] };
}
