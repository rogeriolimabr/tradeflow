import { rota } from '@/nucleo/servidor/rota';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Lista «Recebido por» da devolução: só id e nome de utilizadores ativos da empresa com perfil de receção; exige poder registar devoluções. */
export const GET = rota((ctx) => ctx.servicos.quero.recebedoresDevolucao(ctx.usuario, ctx.query));
