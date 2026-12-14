import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { EntradaReconciliar } from '@/modulos/quero/entradas-http';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reconciliação de anulações (reconciliarAnulacoesOlive): modo prever (omissão) ou executar; só admin/gestor; sem mexer em stock nem reembolsos. */
export const POST = rota(async (ctx) => ctx.servicos.quero.reconciliarAnulacoes(ctx.usuario, await corpoValidado(ctx, EntradaReconciliar)));
