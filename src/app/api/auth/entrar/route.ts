import { z } from 'zod';
import { rota } from '@/nucleo/servidor/rota';
import { corpoValidado } from '@/nucleo/servidor/validar';
import { cookieSessao, pedidoDaApp } from '@/modulos/acesso/servidor/autenticacao';
import { usuarioPublico } from '@/modulos/acesso/servidor/usuario-publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Entrada do login validada com Zod (decisão D14): nada chega ao serviço sem forma conhecida. */
const EsquemaEntrar = z.object({
  email: z.string({ error: 'Indique o e-mail.' }).trim().toLowerCase().max(200, 'E-mail longo demais.').pipe(z.email({ error: 'Indique um e-mail válido.' })),
  senha: z.string({ error: 'Indique a senha.' }).min(1, 'Indique a senha.').max(200, 'Senha longa demais.'),
});

export const POST = rota(async (ctx) => {
  const { acesso, store, config } = ctx.servicos;
  const { email, senha } = await corpoValidado(ctx, EsquemaEntrar);
  const { usuario, token, maxAgeSeg } = acesso.entrar({ email, senha, ip: ctx.ip, agente: ctx.request.headers.get('user-agent') });
  if (pedidoDaApp(ctx.request)) return { usuario: usuarioPublico(store, usuario), token, expira_em_seg: maxAgeSeg };
  ctx.cabecalhos['Set-Cookie'] = cookieSessao(token, maxAgeSeg, config.cookieSeguro);
  return { usuario: usuarioPublico(store, usuario) };
}, { publica: true });
