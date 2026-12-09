import { rota, type ContextoAutenticado } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { usuarioReal } from '@/nucleo/ver-como';
import { EntradaVerComo } from '@/modulos/acesso/servidor/ver-como';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sessaoDe = (ctx: ContextoAutenticado): string | null => ctx.servicos.acesso.sessoes.validar(ctx.token)?.id ?? null;

/** Estado do modo «ver como» desta sessão (para a faixa no topo). */
export const GET = rota((ctx) => ({ ver_como: ctx.servicos.acesso.verComo.estado(sessaoDe(ctx), usuarioReal(ctx.usuario)) }));

/** Inicia o modo: { empresa_id, funcao }. Decide a permissão `ver_como` o serviço, sobre o utilizador verdadeiro. */
export const POST = rota(async (ctx) => ({ ver_como: ctx.servicos.acesso.verComo.iniciar(usuarioReal(ctx.usuario), sessaoDe(ctx) ?? '', await corpoValidado(ctx, EntradaVerComo)) }));

/** Sai do modo. */
export const DELETE = rota((ctx) => {
  ctx.servicos.acesso.verComo.terminar(usuarioReal(ctx.usuario), sessaoDe(ctx) ?? '');
  return { ver_como: null };
});
