/** Regras puras do ecrã dos avisos de atenção: só leitura, urgentes ativos primeiro. */

export type AvisoAtencaoEcra = { id: string; titulo?: string | null; tipo?: string | null; cliente_nome?: string | null; urgente?: boolean | null; ativo?: boolean | null; data_expiracao?: string | null; total_assinaturas?: number | null; criado_em?: string | null };

export const estaVigente = (a: AvisoAtencaoEcra, agora: string): boolean => a.ativo === true && (!a.data_expiracao || a.data_expiracao > agora);

/** Vigentes primeiro (urgentes à frente, mais recente primeiro); expirados e inativos no fim. */
export function ordenarAvisosAtencao<T extends AvisoAtencaoEcra>(lista: readonly T[], agora: string): T[] {
  return [...lista].sort((a, b) => {
    const va = estaVigente(a, agora); const vb = estaVigente(b, agora);
    if (va !== vb) return va ? -1 : 1;
    if (va && (a.urgente === true) !== (b.urgente === true)) return a.urgente === true ? -1 : 1;
    return (b.criado_em ?? '').localeCompare(a.criado_em ?? '');
  });
}

export function resumoDeAvisosAtencao(lista: readonly AvisoAtencaoEcra[], agora: string): { total: number; vigentes: number; urgentes: number; assinaturas: number } {
  const vigentes = lista.filter((a) => estaVigente(a, agora));
  return {
    total: lista.length,
    vigentes: vigentes.length,
    urgentes: vigentes.filter((a) => a.urgente === true).length,
    assinaturas: lista.reduce((s, a) => s + (a.total_assinaturas ?? 0), 0),
  };
}
