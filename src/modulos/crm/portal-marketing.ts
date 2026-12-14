import { z } from 'zod';

/**
 * Consulta de marketing do portal (réplica de olivePortalMarketing.ts do Base44), só regras puras: recebe linhas já filtradas pela
 * conta e pelo ambiente e devolve só as colunas públicas. Orçamentos, fees e contactos NUNCA entram na resposta.
 */
export const SUBS_MARKETING = ['campanhas', 'publicacoes', 'influencers'] as const;
export type SubMarketing = (typeof SUBS_MARKETING)[number];

const ESTADOS: Record<SubMarketing, readonly string[]> = {
  campanhas: ['RASCUNHO', 'ATIVA', 'PAUSADA', 'CONCLUIDA', 'CANCELADA'],
  publicacoes: ['PLANEADA', 'PUBLICADA', 'ATRASADA', 'CANCELADA'],
  influencers: ['ATIVO', 'INATIVO'],
};
const COLUNAS: Record<SubMarketing, readonly string[]> = {
  campanhas: ['id', 'nome', 'status'],
  publicacoes: ['id', 'campanha_id', 'influencer_id', 'canal', 'status', 'aprovada'],
  influencers: ['id', 'nome', 'canais', 'status'],
};

const pedidoSchema = z.object({
  sub: z.enum(SUBS_MARKETING).default('publicacoes'),
  status: z.string().max(20).optional(),
  aprovada: z.enum(['sim', 'nao']).optional(),
  campanha_id: z.string().max(100).optional(),
  id: z.string().max(100).optional(),
  pesquisa: z.string().max(80).optional(),
});
export type PedidoMarketing = z.input<typeof pedidoSchema>;
export type LinhaMarketing = Record<string, string | number | boolean | null | undefined>;

export class ErroMarketingPortal extends Error {
  readonly status: 400 | 404;
  constructor(message: string, status: 400 | 404) { super(message); this.status = status; }
}

/** Query do HTTP (texto) → pedido de marketing; chaves desconhecidas ignoradas. */
export function pedidoMarketingDe(query: Record<string, string | undefined>): PedidoMarketing {
  const p: PedidoMarketing = {};
  for (const k of ['sub', 'status', 'aprovada', 'campanha_id', 'id', 'pesquisa'] as const) if (query[k]) (p as Record<string, string>)[k] = query[k] as string;
  return p;
}

export function consultaMarketing(bruto: PedidoMarketing, linhas: LinhaMarketing[], campanhas: LinhaMarketing[] = []) {
  const r = pedidoSchema.safeParse(bruto);
  if (!r.success) throw new ErroMarketingPortal('Consulta de marketing inválida', 400);
  const x = r.data;
  if (x.status && !ESTADOS[x.sub].includes(x.status)) throw new ErroMarketingPortal('Estado inválido', 400);
  if (x.aprovada && x.sub !== 'publicacoes') throw new ErroMarketingPortal('Filtro de aprovação só para publicações', 400);
  const termo = x.pesquisa?.toLowerCase();
  const nomes = new Map(campanhas.map((c) => [String(c.id), String(c.nome ?? '')]));
  const sel = linhas.filter((l) => (!x.status || l.status === x.status) && (!x.id || l.id === x.id)
    && (!x.campanha_id || l.campanha_id === x.campanha_id)
    && (!x.aprovada || (x.aprovada === 'sim' ? l.aprovada === true : l.aprovada !== true))
    && (!termo || String(l.nome ?? '').toLowerCase().includes(termo)));
  if (x.id && !sel.length) throw new ErroMarketingPortal('Registo não encontrado', 404);
  const itens = sel.map((l) => {
    const o: LinhaMarketing = {};
    for (const c of COLUNAS[x.sub]) o[c] = l[c] ?? null;
    if (x.sub === 'publicacoes') o.campanha_nome = nomes.get(String(l.campanha_id)) ?? null;
    return o;
  });
  const totais: Record<string, number> = { total: sel.length };
  if (x.sub === 'publicacoes') {
    totais.previstos = sel.filter((l) => l.status !== 'CANCELADA').length;
    totais.publicados = sel.filter((l) => l.status === 'PUBLICADA').length;
    totais.aprovados = sel.filter((l) => l.aprovada === true).length;
  }
  return { sub: x.sub, itens, totais, fuso: 'Africa/Luanda' };
}
