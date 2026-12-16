/** Regras puras do ecrã das atribuições a confirmar: só leitura, ordena e resume. */

export type AtribuicaoEcra = { id: string; loja_nome?: string | null; modulo?: string | null; status?: string | null; acao_tomada?: string | null; loja_nao_listada?: boolean | null; data?: string | null };

export const estaPorConfirmar = (a: AtribuicaoEcra): boolean => (a.status ?? 'PENDENTE') === 'PENDENTE';

/** Pendentes primeiro (pedidos de cadastro de loja à frente), a mais antiga primeiro; decididas no fim, a mais recente à frente. */
export function ordenarAtribuicoes<T extends AtribuicaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const pa = estaPorConfirmar(a); const pb = estaPorConfirmar(b);
    if (pa !== pb) return pa ? -1 : 1;
    if (pa) {
      const na = a.loja_nao_listada === true; const nb = b.loja_nao_listada === true;
      if (na !== nb) return na ? -1 : 1;
      return (a.data ?? '').localeCompare(b.data ?? '');
    }
    return (b.data ?? '').localeCompare(a.data ?? '');
  });
}

export function resumoDeAtribuicoes(lista: readonly AtribuicaoEcra[]): { total: number; porConfirmar: number; lojasNaoListadas: number; confirmadas: number; corrigidas: number } {
  return {
    total: lista.length,
    porConfirmar: lista.filter(estaPorConfirmar).length,
    lojasNaoListadas: lista.filter((a) => estaPorConfirmar(a) && a.loja_nao_listada === true).length,
    confirmadas: lista.filter((a) => a.status === 'CONFIRMADA').length,
    corrigidas: lista.filter((a) => a.status === 'CORRIGIDA').length,
  };
}
