import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaPrimeiroMes } from '@/modulos/organizacao/entradas-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Carteira do 1.º mês (criarWalletInicial): só o administrador; saldo = 1 mensalidade dos contratos ativos; reenvio não duplica. */
export const POST = rota(async (ctx) => {
  const r = ctx.servicos.organizacao.carteiraPrimeiroMes(ctx.usuario, await corpoValidado(ctx, EntradaPrimeiroMes));
  ctx.status = r.criada ? 201 : 200;
  return r;
});
