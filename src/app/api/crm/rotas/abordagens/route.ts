import { rota } from '@/nucleo/servidor/rota';
import '@/modulos/crm/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Abordagens (paragens de prospeção concluídas) de uma rota: GET /api/crm/rotas/abordagens?rota_id= */
export const GET = rota(async (ctx) => ({ items: ctx.servicos.crm.abordagensDaRota(ctx.usuario, String(ctx.query.rota_id ?? '')) }));
