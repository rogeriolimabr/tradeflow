import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** O meu dia da supervisão (?data=AAAA-MM-DD) e, com ?anteriores=1, os 30 dias anteriores. Só leitura. */
export const GET = rota((ctx) => (ctx.query.anteriores === '1' ? ctx.servicos.campo.diasAnterioresSupervisor(ctx.usuario) : ctx.servicos.campo.meuDiaSupervisor(ctx.usuario, ctx.query)));
