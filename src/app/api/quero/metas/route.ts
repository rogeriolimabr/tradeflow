import { rota } from '@/nucleo/servidor/rota';
import '@/modulos/quero/servidor/tipos-servicos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Apuramento das metas comerciais do mês (?mes=AAAA-MM&vendedor_id=): só perfis de venda/gestão, sempre da própria empresa. */
export const GET = rota((ctx) => ctx.servicos.quero.apurarMetasMes(ctx.usuario, ctx.query));
