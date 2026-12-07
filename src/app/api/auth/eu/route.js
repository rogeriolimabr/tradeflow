import { rota } from '@/nucleo/servidor/rota';
import { usuarioPublico } from '@/modulos/acesso/servidor/usuario-publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota((ctx) => ({ usuario: usuarioPublico(ctx.servicos.store, ctx.usuario) }));
