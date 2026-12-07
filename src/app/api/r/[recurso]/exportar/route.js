import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => {
  const nome = recursoDe(ctx);
  const csv = ctx.servicos.planilhas.exportar(ctx.usuario, nome, ctx.query);
  const dia = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tradeflow-${nome}-${dia}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
});
