import crypto from 'node:crypto';

const N = 16384; // custo do scrypt: seguro e rápido o bastante num telemóvel
const TAMANHO = 64;

export function gerarHash(senha) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(senha), sal, TAMANHO, { N });
  return `scrypt$${N}$${sal.toString('base64')}$${hash.toString('base64')}`;
}

export function conferirSenha(senha, guardado) {
  if (typeof guardado !== 'string') return false;
  const partes = guardado.split('$');
  if (partes.length !== 4 || partes[0] !== 'scrypt') return false;
  const n = Number(partes[1]);
  const sal = Buffer.from(partes[2], 'base64');
  const esperado = Buffer.from(partes[3], 'base64');
  const obtido = crypto.scryptSync(String(senha), sal, esperado.length, { N: n });
  return crypto.timingSafeEqual(obtido, esperado);
}

/** Senha temporária legível (sem 0/O/1/l). */
export function senhaTemporaria(tamanho = 10) {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(tamanho);
  let s = '';
  for (const b of bytes) s += letras[b % letras.length];
  return s;
}

export function validarForcaSenha(senha) {
  const s = String(senha ?? '');
  if (s.length < 8) return 'A senha precisa de pelo menos 8 caracteres.';
  if (s.length > 128) return 'Senha longa demais.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Use letras e números.';
  return null;
}
