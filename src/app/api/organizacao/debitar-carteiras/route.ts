import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Débito diário de todas as carteiras (debitoDiarioWallets): só o administrador; repetir no mesmo dia não debita de novo. */
export const POST = rota((ctx) => ctx.servicos.organizacao.debitarCarteiras(ctx.usuario));
