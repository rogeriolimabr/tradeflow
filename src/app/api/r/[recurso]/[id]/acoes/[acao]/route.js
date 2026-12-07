import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Ações próprias declaradas por um recurso (def.acoes), ex.: redefinir senha de um usuário.
export const POST = rota((ctx) => ctx.servicos.registros.executarAcao(ctx.usuario, recursoDe(ctx), ctx.params.id, ctx.params.acao));
