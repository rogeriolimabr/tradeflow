import crypto from 'node:crypto';
import { z } from 'zod';

const N = 16384; // custo do scrypt: seguro e rápido o bastante num telemóvel
const TAMANHO = 64;

/** Qualquer entrada que não seja texto conta como texto vazio (a senha nunca é coagida para "undefined"). */
const Texto = z.string().catch('');
const TamanhoSenhaTemporaria = z.number().int().min(4).max(64);
const SenhaGuardada = z.string().regex(/^scrypt\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);

export function gerarHash(senha: string): string {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(Texto.parse(senha), sal, TAMANHO, { N });
  return `scrypt$${N}$${sal.toString('base64')}$${hash.toString('base64')}`;
}

// tipo-unknown: o valor guardado vem da base e pode estar ausente ou corrompido.
export function conferirSenha(senha: string, guardado: unknown): boolean {
  const valido = SenhaGuardada.safeParse(guardado);
  if (!valido.success) return false;
  const [, custo, salTexto, hashTexto] = valido.data.split('$');
  const n = Number(custo);
  const sal = Buffer.from(salTexto ?? '', 'base64');
  const esperado = Buffer.from(hashTexto ?? '', 'base64');
  if (!esperado.length) return false;
  const obtido = crypto.scryptSync(Texto.parse(senha), sal, esperado.length, { N: n });
  return crypto.timingSafeEqual(obtido, esperado);
}

/** Senha temporária legível (sem 0/O/1/l). */
export function senhaTemporaria(tamanho = 10): string {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(TamanhoSenhaTemporaria.parse(tamanho));
  let s = '';
  for (const b of bytes) s += letras[b % letras.length];
  return s;
}

// tipo-unknown: a senha nova vem do corpo do pedido.
export function validarForcaSenha(senha: unknown): string | null {
  const s = Texto.parse(senha);
  if (s.length < 8) return 'A senha precisa de pelo menos 8 caracteres.';
  if (s.length > 128) return 'Senha longa demais.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Use letras e números.';
  return null;
}
