import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Recebe a fila de operações feitas sem internet. Idempotente: reenviar não duplica. */
export const POST = rota(async (ctx) => {
  const corpo = await ctx.corpo();
  return ctx.servicos.campo.sincronizar(ctx.usuario, corpo.operacoes);
}, { limite: 2_000_000 });
