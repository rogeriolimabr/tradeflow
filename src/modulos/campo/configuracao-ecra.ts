/** Regras puras do ecrã da configuração do campo (o servidor valida o valor pelo tipo e escreve o log; isto só agrupa e ordena). */

export type DefinicaoEcra = { id: string; chave?: string | null; valor?: string | null; tipo?: string | null; grupo?: string | null; atualizado_em?: string | null };
export type EntradaLogEcra = { id: string; resumo?: string | null; data_hora?: string | null; usuario_email?: string | null };

/** Texto do valor: Sim/Não para boolean, o próprio valor nos outros tipos. */
export function valorDaDefinicao(d: DefinicaoEcra): string {
  const v = String(d.valor ?? '').trim();
  if (d.tipo === 'boolean') return v === 'true' ? 'Ativo' : v === 'false' ? 'Inativo' : v;
  return v;
}

/** Grupos por ordem alfabética (sem grupo no fim, como «Geral»); dentro de cada um, por chave. */
export function agruparDefinicoes<T extends DefinicaoEcra>(lista: readonly T[]): { grupo: string; itens: T[] }[] {
  const mapa = new Map<string, T[]>();
  for (const d of lista) {
    const g = (d.grupo ?? '').trim() || 'Geral';
    mapa.set(g, [...(mapa.get(g) ?? []), d]);
  }
  const peso = (g: string) => (g === 'Geral' ? 1 : 0);
  return [...mapa.entries()]
    .sort(([a], [b]) => peso(a) - peso(b) || a.localeCompare(b, 'pt'))
    .map(([grupo, itens]) => ({ grupo, itens: [...itens].sort((x, y) => String(x.chave ?? '').localeCompare(String(y.chave ?? ''))) }));
}

/** Log do mais recente para o mais antigo. */
export function ordenarLogConfiguracao<T extends EntradaLogEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.data_hora ?? '').localeCompare(a.data_hora ?? ''));
}

export type ItemMenuEcra = { id: string; chave?: string | null; rota?: string | null; nome_exibicao?: string | null; nome_padrao?: string | null; ativo?: boolean | null; ordem?: number | null; grupo?: string | null; apenas_admin?: boolean | null };

/** Menu do campo: ativos primeiro, depois por ordem e nome. */
export function ordenarMenuCampo<T extends ItemMenuEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) =>
    Number(b.ativo !== false) - Number(a.ativo !== false)
    || (a.ordem ?? 0) - (b.ordem ?? 0)
    || String(a.nome_exibicao ?? '').localeCompare(String(b.nome_exibicao ?? ''), 'pt'));
}

/** Linha de apoio de um item do menu: rota, grupo e se é só da gestão. */
export function detalheItemMenu(i: ItemMenuEcra): string {
  return [i.rota, i.grupo, i.apenas_admin ? 'só gestão' : null, i.ativo === false ? 'inativo' : null].filter((x) => x && String(x).trim()).join(' · ');
}
