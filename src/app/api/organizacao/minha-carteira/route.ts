import { rota } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Carteira pré-paga da própria empresa e movimentos recentes: o serviço exige `ler` carteiras e fecha à própria empresa. */
export const GET = rota((ctx) => ctx.servicos.organizacao.minhaCarteira(ctx.usuario, ctx.query));
