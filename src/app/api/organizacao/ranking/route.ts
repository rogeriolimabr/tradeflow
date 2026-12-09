import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Ranking MAIS_ATIVO de uma campanha (?campanha_id=): o serviço exige `ler` campanhas e fecha à própria empresa. */
export const GET = rota((ctx) => ctx.servicos.organizacao.ranking(ctx.usuario, ctx.query));
