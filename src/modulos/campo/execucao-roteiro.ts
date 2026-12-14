// Regras puras da execução do roteiro da ação (réplica de ExecucaoRoteiroCampo do Base44). Não lê nem grava nada.

export type RespostaExecucao = { resposta?: string | null; resposta_opcao?: string | null; resposta_numero?: number | null; resposta_lista?: string | null };

/** Resumo (texto) do que estava respondido antes de uma correção; guarda-se em valor_anterior. */
export function valorAnteriorExecucao(r: RespostaExecucao): string {
  return JSON.stringify({ resposta: r.resposta ?? null, resposta_opcao: r.resposta_opcao ?? null, resposta_numero: r.resposta_numero ?? null, resposta_lista: r.resposta_lista ?? null });
}

/** Passo concluído só se corrige pela supervisão, com motivo de pelo menos 5 letras; passo por concluir qualquer um (dono) altera. */
export function erroAlterarExecucao(o: { concluido: boolean; veEquipa: boolean; motivo?: string | null }): string | null {
  if (!o.concluido) return null;
  if (!o.veEquipa) return 'Um passo concluído só a supervisão corrige.';
  if ((o.motivo ?? '').trim().length < 5) return 'Indique o motivo da correção (mínimo 5 letras).';
  return null;
}
