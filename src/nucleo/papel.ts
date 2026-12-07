// Conceito do núcleo: o superusuário. Sem dependências (evita ciclos de import).
export const PAPEL_ADMIN = 'admin';

export function ehAdmin(usuario: { papel?: string } | null | undefined): boolean {
  return usuario?.papel === PAPEL_ADMIN;
}
