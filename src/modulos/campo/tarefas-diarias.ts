// Regras puras das tarefas do dia (réplica de TarefaDiariaCampo / gerirTarefasDiariasCampo do Base44). Não lê nem grava nada.

export const MAX_TAREFA = 500;
export const ORIGENS_TAREFA = ['MANUAL', 'ATRIBUIDA', 'PEDIDO_DONO'] as const;
export type OrigemTarefa = (typeof ORIGENS_TAREFA)[number];

/** Texto da tarefa obrigatório, no máximo 500 caracteres. */
export function erroTextoTarefa(texto: string | null | undefined): string | null {
  const t = (texto ?? '').trim();
  if (!t) return 'Escreve a tarefa.';
  if (t.length > MAX_TAREFA) return `Máximo ${MAX_TAREFA} caracteres.`;
  return null;
}

/** Quem não é da equipa de supervisão só cria tarefas MANUAIS para si; a supervisão escolhe a origem (omissão: ATRIBUIDA se for para outra pessoa, MANUAL se for para si). */
export function origemDaTarefa(p: { veEquipa: boolean; pedida: string | null | undefined; paraOutraPessoa: boolean }): OrigemTarefa {
  if (!p.veEquipa) return 'MANUAL';
  const pedida = (p.pedida ?? '').trim();
  if ((ORIGENS_TAREFA as readonly string[]).includes(pedida)) return pedida as OrigemTarefa;
  return p.paraOutraPessoa ? 'ATRIBUIDA' : 'MANUAL';
}

/** Concluir só se ainda estiver pendente. */
export function erroConcluirTarefa(estado: string): { status: number; erro: string } | null {
  return estado === 'PENDENTE' ? null : { status: 409, erro: 'A tarefa já está concluída.' };
}
