/** Regras puras do ecrã de erros e pendências dos cupões (o servidor decide quem trata e como; isto só ordena e resume). */

export type ErroCupaoEcra = { id: string; tipo_erro?: string | null; severidade?: string | null; status: string; acao_nome?: string | null; promotora_nome?: string | null; loja_nome?: string | null; numero_afetado?: string | null; descricao?: string | null; corrigido_por_nome?: string | null; nota_correcao?: string | null; data_analise?: string | null };
export type PendenciaCupaoEcra = { id: string; tipo?: string | null; mensagem?: string | null; acao_nome?: string | null; promotora_nome?: string | null; loja_nome?: string | null; data?: string | null; saldo_sistema?: number | null; declarado?: number | null; resolvido?: boolean | null; resolvido_por_nome?: string | null };

const ABERTOS = new Set(['PENDENTE', 'EM_ANALISE']);
const GRAVIDADE: Record<string, number> = { critica: 0, alta: 1, media: 2, baixa: 3 };

export const ROTULO_ESTADO_ERRO: Record<string, string> = { PENDENTE: 'Pendente', EM_ANALISE: 'Em análise', CORRIGIDO: 'Corrigido', IGNORADO: 'Ignorado', FALSO_POSITIVO: 'Falso positivo' };
export const ROTULO_SEVERIDADE: Record<string, string> = { critica: 'Crítica', alta: 'Alta', media: 'Média', baixa: 'Baixa' };

/** Por tratar primeiro; dentro do grupo, a mais grave e depois a análise mais recente. */
export function ordenarErrosCupao<T extends ErroCupaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(!ABERTOS.has(a.status)) - Number(!ABERTOS.has(b.status)) || (GRAVIDADE[a.severidade ?? ''] ?? 9) - (GRAVIDADE[b.severidade ?? ''] ?? 9) || (b.data_analise ?? '').localeCompare(a.data_analise ?? ''));
}

/** Por resolver primeiro; dentro do estado, o dia mais recente. */
export function ordenarPendenciasCupao<T extends PendenciaCupaoEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(a.resolvido === true) - Number(b.resolvido === true) || (b.data ?? '').localeCompare(a.data ?? ''));
}

export function resumoDeErrosCupao(erros: readonly ErroCupaoEcra[], pendencias: readonly PendenciaCupaoEcra[]): { porTratar: number; criticosPorTratar: number; tratados: number; pendenciasPorResolver: number } {
  const abertos = erros.filter((e) => ABERTOS.has(e.status));
  return {
    porTratar: abertos.length,
    criticosPorTratar: abertos.filter((e) => e.severidade === 'critica').length,
    tratados: erros.length - abertos.length,
    pendenciasPorResolver: pendencias.filter((p) => p.resolvido !== true).length,
  };
}

/** Diferença entre o declarado e o saldo do sistema (positiva = declarou a mais); sem um dos valores não há diferença. */
export function diferencaDaPendencia(p: PendenciaCupaoEcra): number | null {
  return Number.isFinite(Number(p.declarado)) && Number.isFinite(Number(p.saldo_sistema)) && p.declarado != null && p.saldo_sistema != null ? Number(p.declarado) - Number(p.saldo_sistema) : null;
}
