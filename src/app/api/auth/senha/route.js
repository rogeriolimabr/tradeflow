import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = rota(async (ctx) => ctx.servicos.acesso.trocarSenha(ctx.usuario, await ctx.corpo(), ctx.token));
