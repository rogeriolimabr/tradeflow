import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaAbordarRota } from '@/modulos/crm/entradas-http';
import '@/modulos/crm/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Abordar estabelecimento em rota de prospeção (rotaOlive abordar): cria ou reutiliza o prospeto e regista a paragem concluída. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.crm.abordarEstabelecimento(ctx.usuario, await corpoValidado(ctx, EntradaAbordarRota));
  ctx.status = r.idempotente ? 200 : 201;
  return r;
});
