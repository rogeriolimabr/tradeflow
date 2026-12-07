import { rota, recursoDe } from '@/nucleo/servidor/rota';
import { semPermissao } from '@/nucleo/servidor/http';
import { pode } from '@/nucleo/permissoes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => {
  if (!pode(ctx.usuario, 'ler', 'auditoria')) throw semPermissao();
  return ctx.servicos.auditoria.listar(ctx.usuario, ctx.query);
});
