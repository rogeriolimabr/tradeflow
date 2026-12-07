import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Início do supervisor: pendências e equipa do dia (?data=AAAA-MM-DD&empresa_id=…). Só leitura. */
export const GET = rota((ctx) => ctx.servicos.campo.inicioSupervisor(ctx.usuario, ctx.query));
