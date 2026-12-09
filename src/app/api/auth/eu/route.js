import { rota } from '@/nucleo/servidor/rota';
import { usuarioReal } from '@/nucleo/ver-como';
import { usuarioPublico } from '@/modulos/acesso/servidor/usuario-publico';
import { descreverVerComo } from '@/modulos/acesso/servidor/ver-como';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** O utilizador tal como o pedido o vê (com «Ver como» ativo, a função vista) e, se houver, o modo «ver como» da sessão. */
export const GET = rota((ctx) => {
  const sessaoId = ctx.servicos.acesso.sessoes.validar(ctx.token)?.id ?? null;
  const modo = ctx.servicos.acesso.verComo.estado(sessaoId, usuarioReal(ctx.usuario));
  return { usuario: usuarioPublico(ctx.servicos.store, ctx.usuario), ver_como: modo ? descreverVerComo(ctx.servicos.store, modo) : null };
});
