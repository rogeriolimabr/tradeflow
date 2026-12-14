import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaAnularPedido } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Anulação manual de um pedido (anularOlive): `prever: true` só mostra o cenário; executar exige motivo e request_id. */
export const POST = rota(async (ctx) => ctx.servicos.quero.anularPedido(ctx.usuario, await corpoValidado(ctx, EntradaAnularPedido)));
