/** Regras puras do ecrã das contas sem perfil: só leitura, por tratar primeiro. */

export type ContaSemPerfilEcra = { id: string; email?: string | null; nome?: string | null; ultimo_acesso?: string | null; marcado_duplicado?: boolean | null };

/** Por tratar (não marcadas como duplicadas) primeiro, a que acedeu mais recentemente à frente. */
export function ordenarContasSemPerfil<T extends ContaSemPerfilEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const da = a.marcado_duplicado === true; const db = b.marcado_duplicado === true;
    if (da !== db) return da ? 1 : -1;
    return (b.ultimo_acesso ?? '').localeCompare(a.ultimo_acesso ?? '');
  });
}

export function resumoDeContasSemPerfil(lista: readonly ContaSemPerfilEcra[]): { total: number; porTratar: number; duplicadas: number } {
  const duplicadas = lista.filter((c) => c.marcado_duplicado === true).length;
  return { total: lista.length, porTratar: lista.length - duplicadas, duplicadas };
}
