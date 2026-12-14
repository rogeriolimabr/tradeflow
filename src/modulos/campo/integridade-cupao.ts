// Regras puras da integridade dos cupões (réplica de ErroCupaoDetectado e PendenciaCupao do Base44). Não lê nem grava nada.
export const TIPOS_ERRO = ['SALDO_NEGATIVO', 'DUPLICADO', 'FORA_SERIE', 'SEM_ENTREGA', 'SERIE_SOBREPOSTA', 'TALAO_DIVERGENTE', 'OUTRO'] as const;
export const SEVERIDADES = ['baixa', 'media', 'alta', 'critica'] as const;
export type EstadoErro = 'PENDENTE' | 'EM_ANALISE' | 'CORRIGIDO' | 'IGNORADO' | 'FALSO_POSITIVO';
const FINAIS: readonly string[] = ['CORRIGIDO', 'IGNORADO', 'FALSO_POSITIVO'];

/** Erro de cupão: só a supervisão trata; PENDENTE → EM_ANALISE → estado final; um estado final não muda mais. */
export function erroTratarErroCupao(o: { veEquipa: boolean; estado: string; novo: EstadoErro }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão trata erros de cupões.' };
  if (FINAIS.includes(o.estado)) return { status: 409, erro: 'Este erro já foi tratado.' };
  if (o.novo === 'EM_ANALISE' && o.estado === 'EM_ANALISE') return { status: 409, erro: 'Este erro já está em análise.' };
  return null;
}

/** Pendência de cupão: só a supervisão resolve, uma só vez. */
export function erroResolverPendencia(o: { veEquipa: boolean; resolvido: boolean }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão resolve pendências de cupões.' };
  if (o.resolvido) return { status: 409, erro: 'Esta pendência já foi resolvida.' };
  return null;
}
