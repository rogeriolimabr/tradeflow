import { rota } from '@/nucleo/servidor/rota';
import { pedidoDoPortal } from '@/modulos/crm/portal-cliente';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Portal do cliente (?modulo=, e só para a administração ?preview=true&conta_id=): o serviço crm.portalConta decide o acesso
 * (cliente só na sua conta, administração pré-visualiza, conta inativa ou módulo fora da lista = 403) e nunca devolve custos.
 */
export const GET = rota((ctx) => ctx.servicos.crm.portalConta(ctx.usuario, pedidoDoPortal(ctx.query)));
