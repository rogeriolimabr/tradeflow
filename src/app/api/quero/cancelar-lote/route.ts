import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaCancelarLote } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cancelamento em lote (cancelarVendasLoteOlive): modo prever (omissão), lote ou selecao; só admin/gestor; 1–20 por chamada. */
export const POST = rota(async (ctx) => ctx.servicos.quero.cancelarVendasLote(ctx.usuario, await corpoValidado(ctx, EntradaCancelarLote)));
