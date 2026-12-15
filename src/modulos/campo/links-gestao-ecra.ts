/** Regras puras do ecrã de Links de gestão da empresa (o servidor guarda só o hash do token e conta os acessos; isto só ordena e resume — token, hash e e-mails nunca se mostram, só a contagem). */

export type LinkGestaoEcra = { id: string; empresa_nome?: string | null; tipo?: string | null; emails_autorizados?: string | null; ativo?: boolean | null; expira_em?: string | null; acessos?: number | null; ultimo_acesso_em?: string | null; revogado_em?: string | null; criado_em?: string | null };

export const ROTULO_TIPO_LINK_GESTAO: Record<string, string> = { GESTAO: 'Gestão', CADASTRO: 'Cadastro' };

/** Nº de e-mails autorizados (JSON inválido = 0); os endereços em si não se mostram. */
export function contarEmailsAutorizados(bruto: string | null | undefined): number {
  try {
    const v = JSON.parse(String(bruto ?? '')) as string[] | null;
    return Array.isArray(v) ? v.length : 0;
  } catch { return 0; }
}

/** Ativo mas já com a validade passada. */
export function linkGestaoExpirado(l: LinkGestaoEcra, agora: number = Date.now()): boolean {
  if (l.ativo === false || !l.expira_em) return false;
  const t = Date.parse(l.expira_em);
  return Number.isFinite(t) && t <= agora;
}

/** Ativos e dentro da validade primeiro, depois expirados, por fim revogados; dentro de cada grupo, o mais recente à frente. */
export function ordenarLinksGestao<T extends LinkGestaoEcra>(lista: readonly T[], agora: number = Date.now()): T[] {
  const grupo = (l: LinkGestaoEcra) => (l.ativo === false ? 2 : linkGestaoExpirado(l, agora) ? 1 : 0);
  return [...lista].sort((a, b) => grupo(a) - grupo(b) || (b.criado_em ?? '').localeCompare(a.criado_em ?? ''));
}

export function resumoDeLinksGestao(lista: readonly LinkGestaoEcra[], agora: number = Date.now()): { validos: number; expirados: number; revogados: number; acessos: number } {
  return {
    validos: lista.filter((l) => l.ativo !== false && !linkGestaoExpirado(l, agora)).length,
    expirados: lista.filter((l) => linkGestaoExpirado(l, agora)).length,
    revogados: lista.filter((l) => l.ativo === false).length,
    acessos: lista.reduce((s, l) => s + (Number.isFinite(Number(l.acessos)) ? Math.max(0, Math.trunc(Number(l.acessos))) : 0), 0),
  };
}
