import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaIniciarRota } from '@/modulos/crm/entradas-http';
import '@/modulos/crm/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Iniciar rota com localização opcional (rotaOlive iniciar): idempotente se já iniciada, recusa a concluída. */
export const POST = rota(async (ctx) => ctx.servicos.crm.iniciarRota(ctx.usuario, await corpoValidado(ctx, EntradaIniciarRota)));
