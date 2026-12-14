import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaVendaDireta } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Venda direta (registrarVendaOlive): pedido, stock, entrega e venda no mesmo ato; só a gestão; reenvio pelo request_id devolve 200 sem duplicar. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.quero.vendaDireta(ctx.usuario, await corpoValidado(ctx, EntradaVendaDireta));
  ctx.status = r._repetido ? 200 : 201;
  return r;
});
