import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaDevolucaoCliente } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Devolução de cliente com várias linhas (registar_devolucao_cliente): só o conforme repõe stock; reenvio pelo request_id devolve 200 sem repetir. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.quero.devolucaoCliente(ctx.usuario, await corpoValidado(ctx, EntradaDevolucaoCliente));
  ctx.status = r._repetido ? 200 : 201;
  return r;
});
