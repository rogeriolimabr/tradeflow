/** Regras puras do ecrã das regras de pontuação (o servidor escolhe a regra; isto só ordena e resume). */
import { REGRA_PADRAO, type RegraGravada } from './regras-pontuacao.ts';

export type RegraEcra = RegraGravada & { id: string; nome?: string | null };

/** Ativas primeiro, depois as da empresa (sem ação) antes das de ação; por nome. */
export function ordenarRegras<T extends RegraEcra>(regras: readonly T[]): T[] {
  const ativa = (r: RegraEcra) => (r.ativo === false || r.ativo === 0 ? 1 : 0);
  const daEmpresa = (r: RegraEcra) => (r.acao_id ? 1 : 0);
  return [...regras].sort((a, b) => ativa(a) - ativa(b) || daEmpresa(a) - daEmpresa(b) || String(a.nome ?? '').localeCompare(String(b.nome ?? '')));
}

const valor = (r: RegraEcra, k: keyof typeof REGRA_PADRAO): number => {
  const n = Number(r[k]);
  return r[k] === null || r[k] === undefined || r[k] === '' || !Number.isFinite(n) ? REGRA_PADRAO[k] : n;
};

/** «Check-in 5 (+3 pontual) · check-out 5 (+2) · atividade 2 · substituição 5 · dia completo +5 · quiz até 20». */
export function resumoDaRegra(r: RegraEcra): string {
  return `Check-in ${valor(r, 'pontos_checkin')} (+${valor(r, 'pontos_checkin_pontual')} pontual) · check-out ${valor(r, 'pontos_checkout')} (+${valor(r, 'pontos_checkout_pontual')}) · atividade ${valor(r, 'pontos_atividade')} · substituição ${valor(r, 'pontos_substituicao')} · dia completo +${valor(r, 'bonus_dia_completo')} · quiz até ${valor(r, 'pontos_quiz_max')}`;
}

/** Onde a regra vale: a ação pelo nome (ou o id) ou «Toda a empresa». */
export const ambitoDaRegra = (r: RegraEcra, nomeDaAcao: (id: string) => string | null | undefined = () => null): string => (r.acao_id ? String(nomeDaAcao(String(r.acao_id)) || r.acao_id) : 'Toda a empresa');
