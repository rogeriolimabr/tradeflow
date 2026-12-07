import { rota, recursoDe } from '@/nucleo/servidor/rota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = rota(({ servicos }) => ({ ok: true, versao: servicos.config.versao, hora: new Date().toISOString() }), { publica: true });
