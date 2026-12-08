// Ranking "MAIS_ATIVO" (réplica de base44/shared/rankingMaisAtivo.ts): pontuação e desempate como regras puras.
// A recolha dos dados (checks, vendas, atas, ocorrências, posts, erros) fica para quem liga o recurso.
export const PESOS_MAIS_ATIVO = {
  pts_visita: 5, pts_checkin: 5, pts_foto: 2, pts_ponto_extra: 10, pts_ocorrencia_foto: 10,
  pts_assiduidade_max: 20, pts_post_rede: 3, desconto_erro: 10, peso_venda_kz: 1000, dias_previstos: 26,
} as const;

export type AtividadeColaborador = {
  user_id: string; visitas: number; checkins: number; fotos: number; ponto_extra: number;
  ocorrencias_foto: number; vendas_kz: number; dias_ponto: number; posts: number; erros: number;
};
export type LinhaRanking = AtividadeColaborador & { total: number; posicao: number };

const POS = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Total de pontos: vendas 1 pt por 1000 Kz (arredondado para baixo); assiduidade até 20; cada erro desconta 10. */
export function pontosMaisAtivo(a: AtividadeColaborador): number {
  const W = PESOS_MAIS_ATIVO;
  const assiduidade = Math.min(W.pts_assiduidade_max, Math.round((POS(a.dias_ponto) / W.dias_previstos) * W.pts_assiduidade_max));
  return POS(a.visitas) * W.pts_visita + POS(a.checkins) * W.pts_checkin + POS(a.fotos) * W.pts_foto
    + POS(a.ponto_extra) * W.pts_ponto_extra + POS(a.ocorrencias_foto) * W.pts_ocorrencia_foto
    + Math.floor(POS(a.vendas_kz) / W.peso_venda_kz) + assiduidade + POS(a.posts) * W.pts_post_rede
    - POS(a.erros) * W.desconto_erro;
}

/** Ordena por total, depois visitas, vendas e dias de ponto (todos decrescentes); posição a partir de 1. */
export function rankingMaisAtivo(atividades: AtividadeColaborador[]): LinhaRanking[] {
  return atividades.map((a) => ({ ...a, total: pontosMaisAtivo(a), posicao: 0 }))
    .sort((a, b) => (b.total - a.total) || (b.visitas - a.visitas) || (b.vendas_kz - a.vendas_kz) || (b.dias_ponto - a.dias_ponto))
    .map((l, i) => ({ ...l, posicao: i + 1 }));
}

/** Atividade em dia de folga (semanal do colaborador ou coletiva da empresa) não conta. Dias: 0 = domingo. */
export function emFolga(data: string, folgaSemanal: readonly number[], folgaColetiva: readonly number[]): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false; // nosemgrep: regex_dos — regex fixa de tamanho constante (AAAA-MM-DD)
  const dia = new Date(`${data}T12:00:00Z`).getUTCDay();
  return folgaColetiva.includes(dia) || folgaSemanal.includes(dia);
}
