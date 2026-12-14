import { rota } from '@/nucleo/servidor/rota';
import { pedidoDoPortal } from '@/modulos/crm/portal-cliente';
import { pedidoMarketingDe } from '@/modulos/crm/portal-marketing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Portal do cliente, marketing: ?sub=campanhas|publicacoes|influencers e filtros; só colunas públicas, da conta e do ambiente dela. */
export const GET = rota((ctx) => ctx.servicos.crm.portalMarketing(ctx.usuario, { ...pedidoDoPortal(ctx.query), ...pedidoMarketingDe(ctx.query) }));
