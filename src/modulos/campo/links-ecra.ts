/** Regras puras do ecrã de Links das ações (o servidor gera o token, conta os acessos e revoga; isto só ordena e resume — o token nunca se mostra). */

export type LinkAcaoEcra = { id: string; acao_nome?: string | null; tipo?: string | null; ativo?: boolean | null; valido_ate?: string | null; acessos?: number | null; ultimo_acesso_em?: string | null; revogacao_motivo?: string | null; criado_em?: string | null };

export const ROTULO_TIPO_LINK: Record<string, string> = { INSCRICAO: 'Inscrição', CAMPO: 'Campo', CLIENTE: 'Cliente' };

/** Ativos primeiro; dentro do estado, o mais recente à frente. */
export function ordenarLinks<T extends LinkAcaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(a.ativo === false) - Number(b.ativo === false) || (b.criado_em ?? '').localeCompare(a.criado_em ?? ''));
}

export function resumoDeLinks(lista: readonly LinkAcaoEcra[]): { ativos: number; revogados: number; acessos: number } {
  return {
    ativos: lista.filter((l) => l.ativo !== false).length,
    revogados: lista.filter((l) => l.ativo === false).length,
    acessos: lista.reduce((s, l) => s + (Number.isFinite(Number(l.acessos)) ? Math.max(0, Math.trunc(Number(l.acessos))) : 0), 0),
  };
}
