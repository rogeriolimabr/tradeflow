import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaReconciliar } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reservas em falta dos pedidos APROVADOS antes do esquema 570 (Issue #241): modo prever (omissão) ou executar; só admin/gestor. */
export const POST = rota(async (ctx) => ctx.servicos.quero.reconciliarReservas(ctx.usuario, await corpoValidado(ctx, EntradaReconciliar)));
