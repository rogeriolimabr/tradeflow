import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Envio de imagem ({ dados: "data:image/jpeg;base64,…", empresa_id? }). Devolve { valor: "arq:…" }. */
export const POST = rota(async (ctx) => {
  const corpo = await ctx.corpo();
  ctx.status = 201;
  return await ctx.servicos.arquivos.guardar(ctx.usuario, corpo.dados, { empresaId: corpo.empresa_id });
}, { limite: 2_200_000 });
