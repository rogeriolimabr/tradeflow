import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Relatório de execução (visitas, GPS, rupturas, ocorrências, ponto e vendas QUERO) entre ?de= e ?ate=. */
export const GET = rota((ctx) => ctx.servicos.campo.relatorio(ctx.usuario, ctx.query));
