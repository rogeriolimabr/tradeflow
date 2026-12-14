// Botão do Pânico (T33): regras puras do pedido de ruptura (PanicRequest do Base44, BotaoPanico.jsx).
// Os valores 15.000 Kz (cobrado) e 5.000 Kz (bónus do promotor) são os do Base44; vêm sempre do servidor, nunca do cliente.

export type EstadoPanico = 'novo' | 'atribuido' | 'em_curso' | 'resolvido' | 'cancelado';

export const PRECO_PANICO_KZ = 15000;
export const BONUS_PROMOTOR_KZ = 5000;
/** % de gôndola antes da intervenção (valor por omissão do Base44). */
export const ANTES_PERCENT = 40;

/** O estado só avança: novo → atribuído → em curso → resolvido; cancelar só antes de resolver. Resolvido e cancelado são finais. */
const SEGUINTES: Record<EstadoPanico, readonly EstadoPanico[]> = {
  novo: ['atribuido', 'cancelado'],
  atribuido: ['em_curso', 'cancelado'],
  em_curso: ['resolvido', 'cancelado'],
  resolvido: [],
  cancelado: [],
};

export const transicaoPermitida = (de: string, para: string): boolean => de === para || (SEGUINTES[de as EstadoPanico]?.includes(para as EstadoPanico) ?? false);

/** Base44: o botão bloqueia quando a carteira do cliente existe e está `bloqueado`. Sem carteira não bloqueia. */
export const carteiraBloqueiaPanico = (carteira: Record<string, unknown> | null | undefined): boolean => carteira?.estado === 'bloqueado'; // tipo-unknown: registo genérico

/** Percentagem de 0 a 100 (inteiro ou decimal). */
export const percentValida = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100; // tipo-unknown: valor ainda não validado
