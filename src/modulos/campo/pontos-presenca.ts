// Pontos da presença na ação (réplica de awardPoints em presencaAcao e das regras de base44/shared/performanceCampo.ts). Regras puras.
import { dentroJanela } from './horario-dia.ts';

export const PONTOS_CHECKIN = 5;
export const PONTOS_CHECKIN_PONTUAL = 3;
export const PONTOS_CHECKOUT = 5;
export const PONTOS_CHECKOUT_PONTUAL = 2;

/** Pontual = janela configurada (início e fim) e hora dentro dela. Sem janela não há bónus de pontualidade. */
export function pontual(hora: string, inicio: string, fim: string): boolean {
  return inicio !== '' && fim !== '' && dentroJanela(hora, inicio, fim, 0);
}
export const pontosCheckin = (estaPontual: boolean): number => PONTOS_CHECKIN + (estaPontual ? PONTOS_CHECKIN_PONTUAL : 0);
export const pontosCheckout = (estaPontual: boolean): number => PONTOS_CHECKOUT + (estaPontual ? PONTOS_CHECKOUT_PONTUAL : 0);

export const PONTOS_SUBSTITUICAO = 5;
export const BONUS_DIA_COMPLETO = 5;

/** Dia completo = há passos obrigatórios e todos têm execução concluída pela pessoa (sem passos obrigatórios não há bónus). */
export function diaCompleto(obrigatorios: readonly string[], concluidos: ReadonlySet<string>): boolean {
  return obrigatorios.length > 0 && obrigatorios.every((id) => concluidos.has(id));
}
export const chaveSubstituicao = (acaoId: string, alocacaoId: string): string => `substituicao:${acaoId}:${alocacaoId}`;
export const chaveDiaCompleto = (acaoId: string, dia: string, pessoaId: string): string => `dia-completo:${acaoId}:${dia}:${pessoaId}`;

export const chaveCheckin = (acaoId: string, dia: string, pessoaId: string): string => `checkin:${acaoId}:${dia}:${pessoaId}`;
export const chaveCheckout = (acaoId: string, dia: string, pessoaId: string): string => `checkout:${acaoId}:${dia}:${pessoaId}`;

/** Tipos que o check-out lança e que a reversão do check-out estorna. */
const ESTORNAVEIS = /^(OPERACAO_CHECKOUT|MERITO_DIA_COMPLETO|MERITO_SUBSTITUICAO)/;

export type EventoPontos = { tipo: string; pontos: number; chave: string };
export type Estorno = { tipo: string; pontos: number; chave: string };

/** Um estorno negativo por evento de check-out, com chave `estorno:<chave original>` (idempotente); sem duplicar os já feitos. */
export function estornosDoCheckout(eventos: readonly EventoPontos[]): Estorno[] {
  const feitos = new Set(eventos.map((e) => e.chave));
  const saida: Estorno[] = [];
  for (const e of eventos) {
    if (!ESTORNAVEIS.test(e.tipo) || e.chave === '') continue;
    const chave = `estorno:${e.chave}`.slice(0, 220);
    if (feitos.has(chave) || saida.some((s) => s.chave === chave)) continue;
    saida.push({ tipo: `ESTORNO_${e.tipo}`.slice(0, 80), pontos: -Math.abs(e.pontos), chave });
  }
  return saida;
}
