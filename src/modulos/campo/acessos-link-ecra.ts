/** Regras puras do ecrã do Log de acessos aos links (registo imutável do servidor; o token, o IP e o navegador nunca se mostram). */

export type AcessoLinkEcra = { id: string; acao_nome?: string | null; tipo?: string | null; identificador?: string | null; nome?: string | null; resultado?: string | null; criado_em?: string | null };

export const ROTULO_RESULTADO_ACESSO: Record<string, string> = {
  SESSAO_ABERTA: 'Sessão aberta', ACESSO_INVALIDO: 'Acesso inválido', LINK_REVOGADO: 'Link revogado', LINK_EXPIRADO: 'Link expirado', REDIRECIONADO_MEU_PAINEL: 'Redirecionado ao painel',
};

/** Recusados (inválido, revogado, expirado) contam como falhas. */
export function acessoFalhado(a: AcessoLinkEcra): boolean {
  return a.resultado === 'ACESSO_INVALIDO' || a.resultado === 'LINK_REVOGADO' || a.resultado === 'LINK_EXPIRADO';
}

/** Falhas primeiro; dentro de cada grupo, o mais recente à frente. */
export function ordenarAcessosLink<T extends AcessoLinkEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(acessoFalhado(b)) - Number(acessoFalhado(a)) || (b.criado_em ?? '').localeCompare(a.criado_em ?? ''));
}

export function resumoDeAcessosLink(lista: readonly AcessoLinkEcra[]): { total: number; falhados: number; anonimos: number } {
  return { total: lista.length, falhados: lista.filter(acessoFalhado).length, anonimos: lista.filter((a) => !a.identificador || a.identificador === 'anónimo').length };
}
