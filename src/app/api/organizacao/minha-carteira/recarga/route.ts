import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaPedirRecarga } from '@/modulos/organizacao/entradas-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Pedido de recarga pelo cliente: nasce PENDENTE na carteira da própria empresa; o saldo só muda quando o administrador aprova. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.organizacao.pedirRecarga(ctx.usuario, await corpoValidado(ctx, EntradaPedirRecarga));
  ctx.status = 201;
  return r;
});
