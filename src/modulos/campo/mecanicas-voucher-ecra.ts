/** Regras puras do ecrã de Mecânicas de vouchers (o servidor fixa a ação e quem configurou; isto só ordena e resume). */

export type MecanicaVoucherEcra = { id: string; acao_nome?: string | null; embalagens_por_voucher?: number | null; limite_vouchers_por_participante?: number | null; voucher_max_por_dia?: number | null; descricao_mecanica?: string | null; ativo?: boolean | number | null; configurado_por_nome?: string | null };

export function mecanicaAtiva(m: MecanicaVoucherEcra): boolean {
  return m.ativo !== false && m.ativo !== 0;
}

/** 0 ou vazio = sem limite. */
export function textoLimite(n: number | null | undefined): string {
  return n ? String(n) : 'sem limite';
}

/** Ativas primeiro; depois por nome da ação. */
export function ordenarMecanicasVoucher<T extends MecanicaVoucherEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(!mecanicaAtiva(a)) - Number(!mecanicaAtiva(b)) || (a.acao_nome ?? '').localeCompare(b.acao_nome ?? ''));
}

export function resumoDeMecanicasVoucher(lista: readonly MecanicaVoucherEcra[]): { total: number; ativas: number; inativas: number } {
  const ativas = lista.filter(mecanicaAtiva).length;
  return { total: lista.length, ativas, inativas: lista.length - ativas };
}
