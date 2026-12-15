/** Regras puras do ecrã dos pedidos de correção de cupão (aprovar ou recusar é do servidor, só da supervisão; isto só ordena e resume). */

export type CorrecaoCupaoEcra = { id: string; status: string; acao_nome?: string | null; loja_nome?: string | null; colaborador_nome?: string | null; numero_anterior?: string | null; numero_novo?: string | null; motivo?: string | null; detalhe?: string | null; data?: string | null; solicitado_em?: string | null; decidido_por_nome?: string | null; motivo_decisao?: string | null };

export const ROTULO_MOTIVO_CORRECAO: Record<string, string> = { NUMERO_ILEGIVEL: 'Número ilegível', CUPOM_DANIFICADO: 'Cupão danificado', ENGANO_COPIAR: 'Engano ao copiar', OUTRO: 'Outro' };
export const ROTULO_ESTADO_CORRECAO: Record<string, string> = { PENDENTE: 'Pendente', APROVADO: 'Aprovado', RECUSADO: 'Recusado' };

const quando = (c: CorrecaoCupaoEcra) => c.solicitado_em ?? c.data ?? '';

/** Pendentes primeiro (os mais antigos antes, por ordem de chegada); depois os decididos, mais recentes antes. */
export function ordenarCorrecoesCupao<T extends CorrecaoCupaoEcra>(lista: readonly T[]): T[] {
  const pend = (c: CorrecaoCupaoEcra) => c.status === 'PENDENTE';
  return [...lista].sort((a, b) => Number(!pend(a)) - Number(!pend(b)) || (pend(a) ? quando(a).localeCompare(quando(b)) : quando(b).localeCompare(quando(a))));
}

export function resumoDeCorrecoesCupao(lista: readonly CorrecaoCupaoEcra[]): { pendentes: number; aprovadas: number; recusadas: number; semNumeroNovo: number } {
  return {
    pendentes: lista.filter((c) => c.status === 'PENDENTE').length,
    aprovadas: lista.filter((c) => c.status === 'APROVADO').length,
    recusadas: lista.filter((c) => c.status === 'RECUSADO').length,
    semNumeroNovo: lista.filter((c) => c.status === 'PENDENTE' && !c.numero_novo).length,
  };
}

/** «12345 → 12354»; sem número novo (cupão ilegível) mostra só o atual. */
export function descreverCorrecao(c: Pick<CorrecaoCupaoEcra, 'numero_anterior' | 'numero_novo'>): string {
  const antes = c.numero_anterior || '—';
  return c.numero_novo ? `${antes} → ${c.numero_novo}` : `${antes} (sem número novo)`;
}
