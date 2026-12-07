import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = rota(async (ctx) => ctx.servicos.planilhas.importar(ctx.usuario, recursoDe(ctx), await ctx.corpo()), { limite: 8_000_000 });
