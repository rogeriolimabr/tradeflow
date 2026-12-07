// Erros HTTP e utilitários de pedido/resposta do núcleo (TypeScript estrito, D14).
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Detalhes extra devolvidos ao cliente junto com a mensagem (ex.: erros por campo, código). */
export interface DetalhesErro {
  erros?: Record<string, string>;
  codigo?: string;
  [chave: string]: string | number | boolean | null | undefined | Record<string, string> | readonly string[];
}

export class ErroHttp extends Error {
  readonly status: number;
  readonly detalhes: DetalhesErro | undefined;

  constructor(status: number, mensagem: string, detalhes?: DetalhesErro) {
    super(mensagem);
    this.name = 'ErroHttp';
    this.status = status;
    this.detalhes = detalhes;
  }
}

// O Next.js pode empacotar este módulo mais de uma vez; por isso não se usa `instanceof`.
// tipo-unknown: recebe qualquer coisa apanhada num catch e diz se é um ErroHttp.
export const ehErroHttp = (e: unknown): e is ErroHttp =>
  typeof e === 'object' && e !== null && (e as { name?: string }).name === 'ErroHttp' && Number.isInteger((e as { status?: number }).status);

export const naoEncontrado = (o = 'Registro'): ErroHttp => new ErroHttp(404, `${o} não encontrado(a).`);
export const semPermissao = (): ErroHttp => new ErroHttp(403, 'Sem permissão para esta ação.');
export const invalido = (erros: Record<string, string>, mensagem = 'Verifique os campos assinalados.'): ErroHttp => new ErroHttp(422, mensagem, { erros });

/** Corpo JSON genérico (objeto) — quem o usa tem de o validar (ver validar.ts). */
export type CorpoJson = Record<string, string | number | boolean | null | object>;

export function lerCorpo(req: IncomingMessage, limiteBytes = 1_000_000): Promise<CorpoJson> {
  return new Promise((resolve, reject) => {
    let total = 0;
    const partes: Buffer[] = [];
    req.on('data', (parte: Buffer) => {
      total += parte.length;
      if (total > limiteBytes) {
        reject(new ErroHttp(413, 'Envio grande demais.'));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => {
      if (!total) return resolve({});
      try {
        const obj: CorpoJson | null = JSON.parse(Buffer.concat(partes).toString('utf8'));
        resolve(obj && typeof obj === 'object' ? obj : {});
      } catch {
        reject(new ErroHttp(400, 'JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

export function lerCookies(cabecalho: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const parte of String(cabecalho ?? '').split(';')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    const k = parte.slice(0, i).trim();
    try {
      out[k] = decodeURIComponent(parte.slice(i + 1).trim());
    } catch {
      /* cookie malformado: ignora */
    }
  }
  return out;
}

export function enviarJson(res: ServerResponse, status: number, dados: object | null): void {
  const corpo = JSON.stringify(dados ?? null);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(corpo),
    'Cache-Control': 'no-store',
  });
  res.end(corpo);
}

export function inteiro(valor: string | number | null | undefined, padrao: number, min: number, max: number): number {
  const n = Number.parseInt(String(valor ?? ''), 10);
  if (!Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, n));
}
