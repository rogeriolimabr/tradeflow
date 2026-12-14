/** Regras puras do ecrã de Marketing (só lê e resume; o servidor decide tudo o que se grava). */
export type CampanhaEcra = { id: string; nome: string; status: string; orcamento_previsto: number; orcamento_executado: number; influencer_ids?: string | null; arquivado?: boolean };
export type InfluencerEcra = { id: string; nome: string; fee_acordado: number; arquivado?: boolean };
export type PublicacaoEcra = { id: string; campanha_id: string; status: string; aprovada: boolean; arquivado?: boolean; canal?: string | null };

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

/** Publicações da campanha em que o botão Aprovar aparece: as mesmas da ação `aprovar` do servidor (não arquivada, não aprovada, não cancelada). */
export function publicacoesParaAprovar(campanhaId: string, publicacoes: PublicacaoEcra[]): PublicacaoEcra[] {
  return publicacoes.filter((p) => p.campanha_id === campanhaId && !p.arquivado && p.aprovada !== true && p.status !== 'CANCELADA');
}
