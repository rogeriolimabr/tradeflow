/** Regras puras do ecrã de Navegação do campo (só leitura; réplica de ConfiguracaoNavegacao). */

export type ItemNavegacaoCampoEcra = { id: string; chave?: string | null; rota?: string | null; nome_padrao?: string | null; nome_exibicao?: string | null; ativo?: boolean | null; ordem?: number | null; grupo?: string | null; apenas_admin?: boolean | null };

/** Ativos primeiro; dentro de cada estado, por grupo, ordem e nome. */
export function ordenarItensNavegacaoCampo<T extends ItemNavegacaoCampoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(b.ativo !== false) - Number(a.ativo !== false)
    || (a.grupo ?? '').localeCompare(b.grupo ?? '')
    || (a.ordem ?? 0) - (b.ordem ?? 0)
    || (a.nome_exibicao ?? '').localeCompare(b.nome_exibicao ?? ''));
}

/** Um item foi renomeado quando o nome de exibição difere do padrão. */
export function itemRenomeado(i: ItemNavegacaoCampoEcra): boolean {
  const p = (i.nome_padrao ?? '').trim();
  return p !== '' && p !== (i.nome_exibicao ?? '').trim();
}

export function resumoDeNavegacaoCampo(lista: readonly ItemNavegacaoCampoEcra[]): { total: number; ativos: number; soGestao: number; renomeados: number } {
  return {
    total: lista.length,
    ativos: lista.filter((i) => i.ativo !== false).length,
    soGestao: lista.filter((i) => i.apenas_admin === true).length,
    renomeados: lista.filter(itemRenomeado).length,
  };
}
