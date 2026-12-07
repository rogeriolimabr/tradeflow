import { rota, recursoDe } from '@/nucleo/servidor/rota';
import { semPermissao } from '@/nucleo/servidor/http';
import { ehAdmin } from '@/nucleo/permissoes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = rota((ctx) => {
  if (!ehAdmin(ctx.usuario)) throw semPermissao();
  ctx.servicos.store.gravarTudo();
  return { pasta: ctx.servicos.store.backupDiario() };
});
