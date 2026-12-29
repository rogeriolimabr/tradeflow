import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** O meu dia da supervisão (?data=AAAA-MM-DD) com ?anteriores=1 os 30 dias anteriores e com ?painel=1 o painel da gestão (?supervisor_id filtra). Só leitura. */
export const GET = rota((ctx) => (ctx.query.painel === '1' ? ctx.servicos.campo.painelSupervisao(ctx.usuario, ctx.query) : ctx.query.anteriores === '1' ? ctx.servicos.campo.diasAnterioresSupervisor(ctx.usuario) : ctx.servicos.campo.meuDiaSupervisor(ctx.usuario, ctx.query)));
