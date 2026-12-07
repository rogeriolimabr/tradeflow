import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => ctx.servicos.painel.resumo(ctx.usuario, ctx.query));
