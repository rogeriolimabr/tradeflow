/** Regras puras do ecrã do painel de pesquisas do repositor (o servidor guarda e filtra por empresa; isto resume o que se mostra à gestão). */
export type PesquisaBruta = {
  id: string; data?: string | null; colaborador_id?: string | null; ruptura_total_qtd?: number | null; abaixo_minimo_qtd?: number | null;
  escolha_manual?: boolean | null; sem_plano?: boolean | null; lojas_dia?: string | null; primeira_acao_amanha?: string | null; dificuldade_descricao?: string | null;
};
export type FiltroPainelEcra = { de?: string; ate?: string; pessoa?: string };
export type LinhaPainel = { id: string; data: string; pessoa: string; lojas: string[]; ruptura: number; abaixoMinimo: number; escolhaManual: boolean; semPlano: boolean; amanha: string; dificuldade: string };
export type ResumoPainel = { total: number; comRuptura: number; escolhaManual: number; porPessoa: { pessoa: string; total: number }[]; linhas: LinhaPainel[] };

export const MAX_LINHAS_PAINEL = 200;

/** Nomes das lojas do bloco 1 (JSON do servidor); JSON inválido conta como lista vazia. */
export function lojasDoDia(texto: string | null | undefined): string[] {
  try {
    const v: unknown = JSON.parse(String(texto ?? '[]')); // tipo-unknown: JSON de texto livre, validado abaixo
    if (!Array.isArray(v)) return [];
    return v.map((x) => (x && typeof x === 'object' ? String((x as { loja_nome?: unknown }).loja_nome ?? '') : '')).filter(Boolean); // tipo-unknown: campo lido de JSON, convertido para texto
  } catch { return []; }
}

/** Filtro do Base44: intervalo de datas inclusivo e pessoa por igualdade; mais recentes primeiro; no máximo 200 linhas (os totais contam todas as filtradas). */
export function resumoPainel(pesquisas: readonly PesquisaBruta[], filtro: FiltroPainelEcra, nomes: Readonly<Record<string, string>>): ResumoPainel {
  const filtradas = pesquisas.filter((p) => {
    const d = String(p.data ?? '');
    return !(filtro.de && !(d >= filtro.de)) && !(filtro.ate && !(d <= filtro.ate)) && !(filtro.pessoa && p.colaborador_id !== filtro.pessoa);
  }).sort((a, b) => String(b.data ?? '').localeCompare(String(a.data ?? '')));
  const por = new Map<string, number>();
  const nomeDe = (p: PesquisaBruta) => nomes[String(p.colaborador_id ?? '')] || '—';
  for (const p of filtradas) por.set(nomeDe(p), (por.get(nomeDe(p)) ?? 0) + 1);
  return {
    total: filtradas.length,
    comRuptura: filtradas.filter((p) => Number(p.ruptura_total_qtd) > 0).length,
    escolhaManual: filtradas.filter((p) => p.escolha_manual === true).length,
    porPessoa: [...por].map(([pessoa, total]) => ({ pessoa, total })).sort((a, b) => b.total - a.total || a.pessoa.localeCompare(b.pessoa)),
    linhas: filtradas.slice(0, MAX_LINHAS_PAINEL).map((p) => ({
      id: p.id, data: String(p.data ?? ''), pessoa: nomeDe(p), lojas: lojasDoDia(p.lojas_dia), ruptura: Number(p.ruptura_total_qtd) || 0, abaixoMinimo: Number(p.abaixo_minimo_qtd) || 0,
      escolhaManual: p.escolha_manual === true, semPlano: p.sem_plano === true, amanha: String(p.primeira_acao_amanha ?? ''), dificuldade: String(p.dificuldade_descricao ?? ''),
    })),
  };
}
