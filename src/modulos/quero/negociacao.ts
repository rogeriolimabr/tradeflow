import { z } from 'zod';

/**
 * Demandas, ofertas e contrapropostas (réplica de createOffer, updateOfferStatus, markOffersViewed,
 * createCounteroffer e respondCounteroffer do app Demanda do Base44), só regras puras.
 * Valores em Kz inteiros. Crédito/carteira (Wallet) e escrow são da T72 [DONO] e ficam fora.
 */

export class ErroNegociacao extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export const ESTADOS_OFERTA_NEGOCIACAO = ['ENVIADA', 'VISTA', 'ACEITE', 'RECUSADA'] as const;
export type EstadoOfertaNegociacao = (typeof ESTADOS_OFERTA_NEGOCIACAO)[number];

export interface DemandaNegociacao {
  dono_id: string;
  estado: 'ABERTA' | 'EM_NEGOCIACAO' | 'ACEITE' | 'EXPIRADA' | 'CANCELADA';
  visibilidade: 'PUBLICA' | 'CONVIDADOS';
  convidados?: string[];
  prazo_final?: string;
}

const textoOferta = z.object({
  preco_unitario_kz: z.coerce.number().finite().gt(0, 'Preço obrigatório e maior que zero').transform((n) => Math.round(n)),
  descricao: z.string().trim().min(1, 'Descrição obrigatória').transform((s) => s.slice(0, 2000)),
  prazo_entrega: z.string().trim().max(200).optional(),
  garantia: z.string().trim().max(200).optional(),
  fotos: z.array(z.string()).default([]).transform((f) => f.slice(0, 8)),
});

/** Trava de acesso à demanda: aberta e dentro do prazo, nunca o dono, convidados só por convite. */
export function verificarAcessoOferta(vendedorId: string, demanda: DemandaNegociacao, agora: string): void {
  if (demanda.estado !== 'ABERTA' && demanda.estado !== 'EM_NEGOCIACAO') throw new ErroNegociacao('Demanda encerrada', 400);
  if (demanda.dono_id === vendedorId) throw new ErroNegociacao('Não pode ofertar na sua própria demanda', 400);
  if (demanda.prazo_final && Date.parse(agora) > Date.parse(demanda.prazo_final)) throw new ErroNegociacao('Prazo final da demanda já passou', 400);
  if (demanda.visibilidade === 'CONVIDADOS' && !(demanda.convidados ?? []).includes(vendedorId)) {
    throw new ErroNegociacao('Demanda só para vendedores convidados', 403);
  }
}

/** Lista de convidados guardada como texto (ids separados por vírgula, ponto e vírgula ou linha). */
// tipo-unknown: valor guardado na base, verificado dentro da função
export function lerConvidados(texto: unknown): string[] {
  if (typeof texto !== 'string') return [];
  return [...new Set(texto.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
}

/** Quem pode ofertar e com que dados: demanda aberta e dentro do prazo, nunca o dono, convidados só por convite. */
// tipo-unknown: entrada bruta, validada com Zod
export function validarOferta(vendedorId: string, demanda: DemandaNegociacao, bruto: unknown, agora: string) {
  const r = textoOferta.safeParse(bruto);
  if (!r.success) throw new ErroNegociacao(r.error.issues[0]?.message ?? 'Oferta inválida', 400);
  verificarAcessoOferta(vendedorId, demanda, agora);
  return { ...r.data, estado: 'ENVIADA' as const };
}

/** A oferta só se lê pelo vendedor que a fez e pelo dono da demanda. */
export function podeLerOferta(utilizadorId: string, ofertaVendedorId: string, demandaDonoId: string): boolean {
  return utilizadorId === ofertaVendedorId || utilizadorId === demandaDonoId;
}

/** Dono abre as ofertas: as ENVIADAS passam a VISTA (só o dono da demanda). */
export function marcarVistas(utilizadorId: string, demandaDonoId: string, estados: EstadoOfertaNegociacao[]): EstadoOfertaNegociacao[] {
  if (utilizadorId !== demandaDonoId) throw new ErroNegociacao('Apenas o dono da demanda', 403);
  return estados.map((e) => (e === 'ENVIADA' ? 'VISTA' : e));
}

/** Aceitar ou recusar: só o dono da demanda, só ofertas ainda por decidir. */
export function decidirOferta(utilizadorId: string, demandaDonoId: string, estado: EstadoOfertaNegociacao, decisao: string): 'ACEITE' | 'RECUSADA' {
  if (decisao !== 'ACEITE' && decisao !== 'RECUSADA') throw new ErroNegociacao('Decisão inválida (ACEITE ou RECUSADA)', 400);
  if (utilizadorId !== demandaDonoId) throw new ErroNegociacao('Apenas o dono da demanda pode aceitar ou recusar ofertas', 403);
  if (estado === 'ACEITE' || estado === 'RECUSADA') throw new ErroNegociacao('Oferta já decidida', 409);
  return decisao;
}

export interface ContrapropostaEntrada { demandaDonoId: string; ofertaVendedorId: string; ofertaDemandaIgual: boolean }

/** Contraproposta: só comprador ou vendedor da oferta; o destinatário é sempre a outra parte; preço inteiro ≥ 0. */
// tipo-unknown: preço bruto da entrada, validado dentro da função
export function criarContraproposta(utilizadorId: string, ctx: ContrapropostaEntrada, destinatarioId: string, preco: unknown) {
  const n = Number(preco);
  if (preco === null || preco === undefined || preco === '' || !Number.isFinite(n) || n < 0) throw new ErroNegociacao('Preço inválido', 400);
  if (!ctx.ofertaDemandaIgual) throw new ErroNegociacao('Oferta inválida', 400);
  const comprador = ctx.demandaDonoId === utilizadorId;
  const vendedor = ctx.ofertaVendedorId === utilizadorId;
  if (!comprador && !vendedor) throw new ErroNegociacao('Não participa desta negociação', 403);
  const certo = comprador ? ctx.ofertaVendedorId : ctx.demandaDonoId;
  if (destinatarioId !== certo) throw new ErroNegociacao('Destinatário inválido', 400);
  return { destinatario_id: certo, preco_kz: Math.round(n), estado: 'PENDENTE' as const };
}

/** Responder: só o destinatário, só uma vez; aceitar leva o preço da contraproposta para a oferta. */
export function responderContraproposta(utilizadorId: string, destinatarioId: string, estado: string, resposta: string, precoKz: number) {
  if (resposta !== 'ACEITE' && resposta !== 'RECUSADA') throw new ErroNegociacao('Estado inválido', 400);
  if (estado !== 'PENDENTE') throw new ErroNegociacao('Contraproposta já respondida', 409);
  if (utilizadorId !== destinatarioId) throw new ErroNegociacao('Apenas o destinatário pode responder', 403);
  return { estado: resposta, novo_preco_oferta_kz: resposta === 'ACEITE' ? precoKz : undefined };
}
