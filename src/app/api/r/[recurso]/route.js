import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => ctx.servicos.registros.listar(ctx.usuario, recursoDe(ctx), ctx.query));

export const POST = rota(async (ctx) => {
  ctx.status = 201;
  return ctx.servicos.registros.criar(ctx.usuario, recursoDe(ctx), await ctx.corpo());
});
