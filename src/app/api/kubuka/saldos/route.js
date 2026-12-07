import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Saldo de cada produto em cada local, calculado do livro de movimentos (null = nunca contado). */
export const GET = rota((ctx) => ctx.servicos.kubuka.saldos(ctx.usuario, ctx.query));
