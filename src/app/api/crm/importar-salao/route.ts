import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaImportarSalao } from '@/modulos/crm/entradas-http';
import '@/modulos/crm/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Importar salão sem duplicar (importarSalaoOlive): cria um PROSPECT ou completa só os campos vazios do duplicado; permissões do recurso crm_clientes. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.crm.importarSalao(ctx.usuario, await corpoValidado(ctx, EntradaImportarSalao));
  ctx.status = r.acao === 'criado' ? 201 : 200;
  return r;
});
