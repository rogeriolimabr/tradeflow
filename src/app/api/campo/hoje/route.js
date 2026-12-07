import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Dia de trabalho do promotor (roteiro, visitas, ponto e catálogo) para usar sem internet. */
export const GET = rota((ctx) => ctx.servicos.campo.hoje(ctx.usuario, ctx.query));
