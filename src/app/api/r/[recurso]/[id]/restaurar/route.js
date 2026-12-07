import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = rota((ctx) => ctx.servicos.registros.restaurar(ctx.usuario, recursoDe(ctx), ctx.params.id));
