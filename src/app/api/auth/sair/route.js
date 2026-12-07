import { rota } from '@/nucleo/servidor/rota';
import { cookieSessao } from '@/modulos/acesso/servidor/autenticacao';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = rota((ctx) => {
  ctx.servicos.acesso.sessoes.encerrar(ctx.token);
  ctx.cabecalhos['Set-Cookie'] = cookieSessao('', 0, ctx.servicos.config.cookieSeguro);
  return { ok: true };
}, { publica: true });
