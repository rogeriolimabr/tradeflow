// Regra de pontuação do campo (réplica de getRule e RegraPontuacaoCampo do Base44). Regras puras.

export type RegraPontos = {
  pontos_checkin: number; pontos_checkin_pontual: number; pontos_checkout: number; pontos_checkout_pontual: number;
  pontos_atividade: number; pontos_substituicao: number; pontos_quiz_max: number; bonus_dia_completo: number;
};
export const CAMPOS_PONTOS = ['pontos_checkin', 'pontos_checkin_pontual', 'pontos_checkout', 'pontos_checkout_pontual', 'pontos_atividade', 'pontos_substituicao', 'pontos_quiz_max', 'bonus_dia_completo'] as const;

/** Valores do Base44 quando não há regra (e valor de cada campo em falta numa regra). */
export const REGRA_PADRAO: RegraPontos = {
  pontos_checkin: 5, pontos_checkin_pontual: 3, pontos_checkout: 5, pontos_checkout_pontual: 2,
  pontos_atividade: 2, pontos_substituicao: 5, pontos_quiz_max: 20, bonus_dia_completo: 5,
};

export type RegraGravada = Partial<Record<(typeof CAMPOS_PONTOS)[number], number | string | null>> & {
  id?: string; acao_id?: string | null; ativo?: boolean | number | null; arquivado?: boolean | number | null; atualizado_em?: string | null; criado_em?: string | null;
};

const ligada = (r: RegraGravada) => !(r.arquivado === true || r.arquivado === 1) && !(r.ativo === false || r.ativo === 0);
const maisRecente = (a: RegraGravada, b: RegraGravada) => String(b.atualizado_em ?? b.criado_em ?? '').localeCompare(String(a.atualizado_em ?? a.criado_em ?? ''));

/**
 * Regra que vale para uma ação: a regra ativa da própria ação; senão a regra ativa da empresa (sem ação); senão os valores padrão.
 * Entre várias, a mais recente. Campo em falta ou inválido fica com o valor padrão.
 */
export function regraDaAcao(regras: readonly RegraGravada[], acaoId: string): RegraPontos {
  const ativas = regras.filter(ligada);
  const daAcao = acaoId ? ativas.filter((r) => r.acao_id === acaoId) : [];
  const daEmpresa = ativas.filter((r) => r.acao_id === undefined || r.acao_id === null || r.acao_id === '');
  const escolhida = [...(daAcao.length ? daAcao : daEmpresa)].sort(maisRecente)[0];
  const saida = { ...REGRA_PADRAO };
  if (!escolhida) return saida;
  for (const k of CAMPOS_PONTOS) {
    const v = escolhida[k];
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) saida[k] = n;
  }
  return saida;
}

/**
 * Bónus do roteiro completo (Base44: `bonus_roteiro_completo ?? bonus_dia_completo ?? 10`): com regra ativa vale o `bonus_dia_completo` dela
 * (0 desliga o bónus); sem nenhuma regra ativa, 10.
 */
export function bonusRoteiroCompleto(regras: readonly RegraGravada[], acaoId: string): number {
  const ativas = regras.filter(ligada);
  const ha = ativas.some((r) => (acaoId ? r.acao_id === acaoId : false) || r.acao_id === undefined || r.acao_id === null || r.acao_id === '');
  return ha ? Math.max(0, regraDaAcao(regras, acaoId).bonus_dia_completo) : 10;
}
