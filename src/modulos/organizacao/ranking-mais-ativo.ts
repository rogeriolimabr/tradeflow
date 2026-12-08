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

// ---- Recolha: dos registos do período para a atividade de cada colaborador (calcularRankingPeriodo) ----
export type FichaCheck = {
  data: string; status_geral?: string | null; hora_chegada?: string | null;
  autores: readonly (string | null | undefined)[]; // created_by_id, repositor_id, preenchido_por_id
  fotos?: readonly (string | null | undefined)[];
};
export type EntradaRanking = {
  /** Só quem está na lista conta (colaboradores ativos + campo da empresa); admin/misto ficam de fora. */
  elegiveis: readonly string[];
  folgaSemanal?: Readonly<Record<string, readonly number[]>>;
  folgaColetiva?: readonly number[];
  checks?: readonly FichaCheck[];
  vendas?: readonly { user_id?: string | null; valor_total?: number | null }[];
  presencas?: readonly { user_id?: string | null; data: string }[];
  ocorrencias?: readonly { user_id?: string | null; foto_url?: string | null }[];
  posts?: readonly { autor_id?: string | null; moderacao_status?: string | null }[];
  erros?: readonly { user_id?: string | null }[];
  /** Pontos extra concluídos por pessoa já resolvidos pelas lojas dela (cada loja do ponto extra conta 1). */
  pontos_extra?: Readonly<Record<string, number>>;
};

/**
 * Regras do Base44: visita = ficha CONCLUIDO; check-in = tem hora de chegada; fotos reais (não "offline:");
 * atividade em folga (semanal ou coletiva) não conta; vendas, ocorrências, posts e erros não olham para folga;
 * assiduidade = dias distintos de presença fora de folga; só posts APROVADO; só ocorrência com foto.
 * Só entra no resultado quem tem alguma atividade.
 */
export function atividadePorColaborador(e: EntradaRanking): AtividadeColaborador[] {
  const ok = new Set(e.elegiveis);
  const colet = e.folgaColetiva ?? [];
  const folga = (uid: string, data: string) => emFolga(data, e.folgaSemanal?.[uid] ?? [], colet);
  const mapa = new Map<string, AtividadeColaborador & { dias: Set<string> }>();
  const eu = (uid: string) => {
    let a = mapa.get(uid);
    if (!a) { a = { user_id: uid, visitas: 0, checkins: 0, fotos: 0, ponto_extra: 0, ocorrencias_foto: 0, vendas_kz: 0, dias_ponto: 0, posts: 0, erros: 0, dias: new Set() }; mapa.set(uid, a); }
    return a;
  };
  for (const c of e.checks ?? []) {
    for (const uid of c.autores) {
      if (!uid || !ok.has(uid) || folga(uid, c.data)) continue;
      const a = eu(uid);
      if (c.status_geral === 'CONCLUIDO') a.visitas += 1;
      if (c.hora_chegada) a.checkins += 1;
      a.fotos += (c.fotos ?? []).filter((f) => f && !String(f).startsWith('offline:')).length;
    }
  }
  for (const v of e.vendas ?? []) if (v.user_id && ok.has(v.user_id)) eu(v.user_id).vendas_kz += POS(Number(v.valor_total ?? 0));
  for (const p of e.presencas ?? []) if (p.user_id && ok.has(p.user_id) && !folga(p.user_id, p.data)) eu(p.user_id).dias.add(p.data);
  for (const o of e.ocorrencias ?? []) if (o.user_id && ok.has(o.user_id) && o.foto_url) eu(o.user_id).ocorrencias_foto += 1;
  for (const p of e.posts ?? []) if (p.autor_id && ok.has(p.autor_id) && p.moderacao_status === 'APROVADO') eu(p.autor_id).posts += 1;
  for (const r of e.erros ?? []) if (r.user_id && ok.has(r.user_id)) eu(r.user_id).erros += 1;
  for (const [uid, n] of Object.entries(e.pontos_extra ?? {})) if (ok.has(uid) && POS(n) > 0) eu(uid).ponto_extra += POS(n);
  return [...mapa.values()].map(({ dias, ...a }) => ({ ...a, dias_ponto: dias.size }));
}
