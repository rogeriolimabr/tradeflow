import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Mostra uma imagem guardada (só para quem é da mesma empresa). */
export const GET = rota(async (ctx) => {
  const { bytes, mime } = await ctx.servicos.arquivos.ler(ctx.usuario, ctx.params.empresa, ctx.params.nome);
  return new Response(bytes, {
    headers: { 'Content-Type': mime, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
});
