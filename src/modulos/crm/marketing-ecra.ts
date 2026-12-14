/** Regras puras do ecrã de Marketing (só lê e resume; o servidor decide tudo o que se grava). */
export type CampanhaEcra = { id: string; nome: string; status: string; orcamento_previsto: number; orcamento_executado: number; influencer_ids?: string | null; arquivado?: boolean };
export type InfluencerEcra = { id: string; nome: string; fee_acordado: number; arquivado?: boolean };
export type PublicacaoEcra = { id: string; campanha_id: string; status: string; aprovada: boolean; canal?: string | null; arquivado?: boolean };

export type ResumoCampanha = {
  id: string; nome: string; status: string; previsto: number; executado: number;
  /** % do previsto já executado (0 se não há previsto); nunca passa de 100 para a barra. */
  executadoPercent: number;
  influencers: string[]; feeTotal: number;
  publicacoes: number; publicadas: number; aprovadas: number; porAprovar: number;
};

// tipo-unknown: número vindo do armazenamento, validado aqui antes de somar.
const num = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

/** Uma linha por campanha não arquivada: orçamento, influenciadores (nomes e fee) e publicações (canceladas fora das contas). */
export function resumirCampanhas(campanhas: CampanhaEcra[], influencers: InfluencerEcra[], publicacoes: PublicacaoEcra[]): ResumoCampanha[] {
  const porId = new Map(influencers.filter((i) => !i.arquivado).map((i) => [i.id, i]));
  return campanhas.filter((c) => !c.arquivado).map((c) => {
    const ids = [...new Set(String(c.influencer_ids ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
    const infs = ids.map((id) => porId.get(id)).filter((i): i is InfluencerEcra => Boolean(i));
    const pubs = publicacoes.filter((p) => !p.arquivado && p.campanha_id === c.id && p.status !== 'CANCELADA');
    const previsto = num(c.orcamento_previsto);
    const executado = num(c.orcamento_executado);
    return {
      id: c.id, nome: c.nome, status: c.status, previsto, executado,
      executadoPercent: previsto > 0 ? Math.min(100, Math.round((executado / previsto) * 100)) : 0,
      influencers: infs.map((i) => i.nome), feeTotal: infs.reduce((s, i) => s + num(i.fee_acordado), 0),
      publicacoes: pubs.length, publicadas: pubs.filter((p) => p.status === 'PUBLICADA').length,
      aprovadas: pubs.filter((p) => p.aprovada).length, porAprovar: pubs.filter((p) => !p.aprovada).length,
    };
  });
}

/** Totais do conjunto de campanhas ATIVAS (rascunho, concluída e cancelada ficam de fora do orçamento em curso). */
export function totaisAtivas(resumos: ResumoCampanha[]): { campanhas: number; previsto: number; executado: number; porAprovar: number } {
  const ativas = resumos.filter((r) => r.status === 'ATIVA');
  return { campanhas: ativas.length, previsto: ativas.reduce((s, r) => s + r.previsto, 0), executado: ativas.reduce((s, r) => s + r.executado, 0), porAprovar: ativas.reduce((s, r) => s + r.porAprovar, 0) };
}

export type PublicacaoPorAprovar = { id: string; campanha: string; canal: string };

/**
 * Publicações que o botão «Aprovar» do ecrã mostra: não arquivadas, ainda não aprovadas e não canceladas
 * (as mesmas que a ação `aprovar` do servidor aceita), de campanhas não arquivadas. O servidor decide sempre.
 */
export function publicacoesPorAprovar(campanhas: CampanhaEcra[], publicacoes: PublicacaoEcra[]): PublicacaoPorAprovar[] {
  const nomes = new Map(campanhas.filter((c) => !c.arquivado).map((c) => [c.id, c.nome]));
  return publicacoes
    .filter((p) => !p.arquivado && !p.aprovada && p.status !== 'CANCELADA' && nomes.has(p.campanha_id))
    .map((p) => ({ id: p.id, campanha: nomes.get(p.campanha_id)!, canal: String(p.canal ?? '').trim() || 'Sem canal' }));
}
