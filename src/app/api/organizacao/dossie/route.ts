import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Dossiê executivo (?empresa_id=&data_inicio=&data_fim=): o serviço exige gestão e fecha à própria empresa. */
export const GET = rota((ctx) => ctx.servicos.organizacao.dossie(ctx.usuario, ctx.query));
