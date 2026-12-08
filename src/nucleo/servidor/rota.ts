// Envolve os Route Handlers do Next.js: autenticação (fornecida por um módulo), CSRF e erros.
import type { Servicos, Usuario } from '../tipos.ts';
import { contextoPronto, type Pronto } from './contexto.ts';
import { Replica } from './replica.ts';
import type { Escrita } from './store-sqlite.ts';
import { ErroHttp, ehErroHttp } from './http.ts';
import { RECURSOS } from '../registro.ts';
import { origemDaApp } from './origens.ts';

const RECURSOS_VALIDOS = (): string[] => Object.keys(RECURSOS);

export type Cabecalhos = Record<string, string>;

/** O que cada rota recebe. `corpo()` só deve ser usado através de corpoValidado (D14). */
export interface ContextoRota {
  request: Request;
  servicos: Servicos;
  usuario: Usuario | null;
  token: string | null;
  status: number;
  cabecalhos: Cabecalhos;
  params: Record<string, string>;
  query: Record<string, string>;
  ip: string;
  // tipo-unknown: corpo JSON por validar; corpoValidado transforma-o num tipo conhecido.
  corpo: () => Promise<unknown>;
}

/** Contexto de uma rota que exige sessão: o utilizador está garantido. */
export type ContextoAutenticado = ContextoRota & { usuario: Usuario };

/** Serializável em JSON (qualquer objeto simples, lista ou primitivo) ou uma Response já pronta. */
type Resposta = object | string | number | boolean | null | undefined;

/** Segundo argumento que o Next passa aos Route Handlers. */
type InfoRota = { params: Promise<Record<string, string>> };

export function json(dados: Resposta, status = 200, cabecalhos: Cabecalhos = {}): Response {
  return new Response(JSON.stringify(dados ?? null), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabecalhos },
  });
}

// tipo-unknown: JSON.parse devolve dados sem forma; só sai como objeto genérico para validar a seguir.
async function lerCorpo(request: Request, limite: number): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > limite) throw new ErroHttp(413, 'Envio grande demais.');
  const texto = await request.text();
  if (texto.length > limite) throw new ErroHttp(413, 'Envio grande demais.');
  if (!texto) return {};
  try {
    const obj: unknown = JSON.parse(texto); // tipo-unknown: ver acima
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    throw new ErroHttp(400, 'JSON inválido.');
  }
}

function conferirOrigem(request: Request): void {
  // Proteção CSRF: só a interface do próprio TradeFlow envia este cabeçalho.
  if (request.headers.get('x-tradeflow') !== '1') throw new ErroHttp(403, 'Pedido recusado.');
  const origem = request.headers.get('origin');
  if (!origem || origemDaApp(origem)) return; // app nativa autorizada: autentica por token Bearer, não por cookie
  let host = '?';
  try { host = new URL(origem).host; } catch { /* inválida */ }
  if (host !== request.headers.get('host')) throw new ErroHttp(403, 'Origem recusada.');
}

type Handler = (request: Request, info: InfoRota) => Promise<Response>;

export function rota(fn: (ctx: ContextoAutenticado) => Resposta | Response | Promise<Resposta | Response>, opcoes?: { publica?: false; limite?: number }): Handler;
export function rota(fn: (ctx: ContextoRota) => Resposta | Response | Promise<Resposta | Response>, opcoes: { publica: true; limite?: number }): Handler;
export function rota(
  fn: (ctx: ContextoAutenticado) => Resposta | Response | Promise<Resposta | Response>,
  { publica = false, limite = 1_000_000 }: { publica?: boolean; limite?: number } = {},
): Handler {
  async function atender(request: Request, info: InfoRota, url: URL, servicos: Servicos): Promise<Response> {
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') conferirOrigem(request);
      const { usuario, token } = servicos.autenticacao.resolver(request, { publica, caminho: url.pathname });
      const ctx: ContextoRota = {
        request, servicos, usuario, token, status: 200, cabecalhos: {},
        params: (await info?.params) ?? {}, // info pode faltar em chamadas diretas (testes)
        query: Object.fromEntries(url.searchParams.entries()),
        ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local',
        corpo: () => lerCorpo(request, limite),
      };
      // Em rotas não públicas, resolver() já lançou 401 se não houver utilizador.
      const resultado = await fn(ctx as ContextoAutenticado);
      return resultado instanceof Response ? resultado : json(resultado, ctx.status, ctx.cabecalhos);
    } catch (e) {
      if (ehErroHttp(e)) return json({ erro: e.message, ...(e.detalhes ?? {}) }, e.status);
      const ref = Date.now().toString(36);
      console.error('[erro %s] %s %s:', ref, request.method, url.pathname, e);
      return json({ erro: `Erro interno (ref. ${ref}). O detalhe ficou no terminal.` }, 500);
    }
  }

  return async (request, info) => {
    const url = new URL(request.url);
    let pronto: Pronto;
    try {
      pronto = await contextoPronto();
      await pronto.replica?.puxar(); // com Turso: traz o que outras instâncias gravaram
    } catch (e) {
      console.error('[base] %s %s:', request.method, url.pathname, e);
      return json({ erro: 'Base de dados indisponível. Tente de novo em instantes.' }, 503);
    }
    const escritas: Escrita[] = [];
    const resposta = await Replica.noPedido(escritas, () => atender(request, info, url, pronto.servicos));
    if (pronto.replica) {
      try {
        await pronto.replica.empurrar(escritas);
      } catch (e) {
        console.error('[base] envio ao Turso falhou em %s %s:', request.method, url.pathname, e);
        return json({ erro: 'Não foi possível gravar na base central: nada foi guardado. Tente de novo.' }, 503);
      }
    }
    return resposta;
  };
}

/** Nome do recurso vindo da URL, validado contra o registo (404 se não existir). */
export function recursoDe(ctx: ContextoRota): string {
  const nome = ctx.params.recurso;
  if (!nome || !RECURSOS_VALIDOS().includes(nome)) throw new ErroHttp(404, 'Recurso inexistente.');
  return nome;
}
