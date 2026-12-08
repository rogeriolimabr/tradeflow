// Ficheiros enviados pelos usuários (fotos das visitas, do ponto…). Genérico: não sabe para que servem.
// Guardados em data/arquivos/<empresa>/<nome>; o registro guarda só o endereço "arq:<empresa>/<nome>".
// Cada empresa só lê os seus ficheiros. Só imagens JPEG/PNG/WebP, conferidas pelos primeiros bytes.
// Onde os bytes ficam: disco local (Termux/dev) ou Vercel Blob privado (quando há BLOB_READ_WRITE_TOKEN) — decisão D4.
import fs from 'node:fs';
import path from 'node:path';
import { put, get } from '@vercel/blob';
import type { Usuario } from '../tipos.ts';
import { pode, ehAdmin } from '../permissoes.ts';
import { PREFIXO_ARQUIVO } from '../tipos-campo.ts';
import { ErroHttp, semPermissao } from './http.ts';
import { novoId } from './store-sqlite.ts';

export const CAPACIDADE_ARQUIVOS = 'arquivos';
export const MAX_BYTES_ARQUIVO = 1_500_000;

type Extensao = 'jpg' | 'png' | 'webp';
interface TipoArquivo { mime: string; assinatura: (b: Buffer) => boolean }

const TIPOS: Readonly<Record<Extensao, TipoArquivo>> = {
  jpg: { mime: 'image/jpeg', assinatura: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: 'image/png', assinatura: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  webp: { mime: 'image/webp', assinatura: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
};
const EXTENSAO: Readonly<Record<string, Extensao>> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const SEGMENTO = /^[A-Za-z0-9_-]{1,64}$/;
const ehExtensao = (x: string | undefined): x is Extensao => x === 'jpg' || x === 'png' || x === 'webp';

export interface Arquivos {
  guardar: (usuario: Usuario, dataUrl: string | null | undefined, opcoes?: { empresaId?: string | null }) => Promise<{ valor: string; bytes: number }>;
  ler: (usuario: Usuario | null | undefined, empresa: string, nome: string) => Promise<{ bytes: Buffer; mime: string }>;
}

/** Onde os bytes ficam. A chave já vem validada: "<empresa>/<nome>.<ext>". */
export interface ArmazenamentoBytes {
  gravar: (chave: string, bytes: Buffer, mime: string) => Promise<void>;
  /** null se não existir. */
  ler: (chave: string) => Promise<Buffer | null>;
}

export function armazenamentoDisco(dadosDir: string): ArmazenamentoBytes {
  const raiz = path.join(dadosDir, 'arquivos');
  return {
    gravar: async (chave, bytes) => {
      const arquivo = path.join(raiz, chave);
      fs.mkdirSync(path.dirname(arquivo), { recursive: true, mode: 0o700 });
      fs.writeFileSync(arquivo, bytes, { mode: 0o600, flag: 'wx' });
    },
    ler: async (chave) => {
      const arquivo = path.join(raiz, chave);
      return fs.existsSync(arquivo) ? fs.readFileSync(arquivo) : null;
    },
  };
}

/** Subconjunto do SDK @vercel/blob que usamos (permite trocar por um falso nos testes). */
export interface SdkBlob {
  put: (pathname: string, body: Buffer, opcoes: { access: 'private'; contentType: string; addRandomSuffix: false; allowOverwrite: false; token: string }) => Promise<object>;
  get: (pathname: string, opcoes: { access: 'private'; token: string }) => Promise<{ statusCode: number; stream: ReadableStream<Uint8Array> | null } | null>;
}

export function armazenamentoBlob(token: string, sdk: SdkBlob = { put, get } as SdkBlob): ArmazenamentoBytes {
  const prefixo = 'arquivos/';
  return {
    gravar: async (chave, bytes, mime) => {
      await sdk.put(prefixo + chave, bytes, { access: 'private', contentType: mime, addRandomSuffix: false, allowOverwrite: false, token });
    },
    ler: async (chave) => {
      const r = await sdk.get(prefixo + chave, { access: 'private', token });
      if (!r || r.statusCode !== 200 || !r.stream) return null;
      return Buffer.from(await new Response(r.stream).arrayBuffer());
    },
  };
}

export function criarArquivos({ config, armazenamento }: { config: { dadosDir: string; blobToken?: string }; armazenamento?: ArmazenamentoBytes }): Arquivos {
  const bytesEm = armazenamento ?? (config.blobToken ? armazenamentoBlob(config.blobToken) : armazenamentoDisco(config.dadosDir));

  function caminho(empresa: string, nome: string): { chave: string; tipo: TipoArquivo } {
    const [base, ext] = String(nome).split('.');
    if (!SEGMENTO.test(String(empresa)) || !SEGMENTO.test(base ?? '') || !ehExtensao(ext)) throw new ErroHttp(404, 'Ficheiro não encontrado.'); // nosemgrep: regex_dos — SEGMENTO é fixa e linear; entrada já limitada
    return { chave: `${empresa}/${base}.${ext}`, tipo: TIPOS[ext] };
  }

  /** Recebe "data:image/jpeg;base64,..." e devolve { valor: 'arq:<empresa>/<nome>', bytes }. */
  async function guardar(usuario: Usuario, dataUrl: string | null | undefined, { empresaId }: { empresaId?: string | null } = {}) {
    if (!pode(usuario, 'criar', CAPACIDADE_ARQUIVOS)) throw semPermissao();
    const empresa = ehAdmin(usuario) ? empresaId : usuario.empresa_id;
    if (!empresa || !SEGMENTO.test(String(empresa))) throw new ErroHttp(422, 'Escolha a empresa do ficheiro.');
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl ?? ''));
    const ext = m?.[1] ? EXTENSAO[m[1]] : undefined;
    if (!m?.[2] || !ext) throw new ErroHttp(422, 'Envie uma imagem JPEG, PNG ou WebP.');
    const bytes = Buffer.from(m[2], 'base64');
    if (!bytes.length || bytes.length > MAX_BYTES_ARQUIVO) throw new ErroHttp(413, 'Imagem grande demais (máximo 1,5 MB).');
    if (!TIPOS[ext].assinatura(bytes)) throw new ErroHttp(422, 'O conteúdo não é uma imagem válida.');
    const nome = `${novoId()}.${ext}`;
    const { chave } = caminho(empresa, nome);
    await bytesEm.gravar(chave, bytes, TIPOS[ext].mime);
    return { valor: `${PREFIXO_ARQUIVO}${empresa}/${nome}`, bytes: bytes.length };
  }

  /** Devolve { bytes, mime } se o usuário pode ver o ficheiro desta empresa. */
  async function ler(usuario: Usuario | null | undefined, empresa: string, nome: string) {
    if (!usuario || (!ehAdmin(usuario) && usuario.empresa_id !== empresa)) throw new ErroHttp(404, 'Ficheiro não encontrado.');
    const { chave, tipo } = caminho(empresa, nome);
    const bytes = await bytesEm.ler(chave);
    if (!bytes) throw new ErroHttp(404, 'Ficheiro não encontrado.');
    return { bytes, mime: tipo.mime };
  }

  return { guardar, ler };
}
