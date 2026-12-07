import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Pedido completo vindo de um canal (app QUERO, WhatsApp, Instagram, loja) — ver docs/QUERO-FLUXO-PEDIDO.md.
 * Idempotente pelo request_id. Produto fora do catálogo recusa o pedido inteiro.
 */
export const POST = rota(async (ctx) => {
  const corpo = await ctx.corpo();
  const pedido = ctx.servicos.quero.criarPedido(ctx.usuario, corpo);
  ctx.status = pedido._repetido ? 200 : 201;
  return pedido;
}, { limite: 300_000 });
