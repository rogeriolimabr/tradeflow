import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => ctx.servicos.registros.obter(ctx.usuario, recursoDe(ctx), ctx.params.id));

export const PATCH = rota(async (ctx) => ctx.servicos.registros.atualizar(ctx.usuario, recursoDe(ctx), ctx.params.id, await ctx.corpo()));

export const DELETE = rota((ctx) => ctx.servicos.registros.excluir(ctx.usuario, recursoDe(ctx), ctx.params.id));
