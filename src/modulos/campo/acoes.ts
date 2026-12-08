// Ações de campo (réplica de Acao do Base44): regras puras.
export const STATUS_ACAO = ['rascunho', 'planeamento', 'ativa', 'concluida', 'cancelada'] as const;

/** ROI (%) = (receita − custo) / custo × 100; sem custo não há ROI (0), como no Base44. Arredondado a 2 casas. */
export function calcularRoi(receitaKz: number, custoKz: number): number {
  if (!(custoKz > 0)) return 0;
  return Math.round(((receitaKz - custoKz) / custoKz) * 10000) / 100;
}

/** Erros por campo de uma ação (nome, período, percentagens). */
// tipo-unknown: registo ainda não validado vindo do pedido
export function validarAcao(a: { nome?: unknown; data_inicio?: unknown; data_fim?: unknown }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (String(a.nome ?? '').trim() === '') erros.nome = 'Indique o nome da ação.';
  const ini = String(a.data_inicio ?? '');
  const fim = String(a.data_fim ?? '');
  if (ini && fim && fim < ini) erros.data_fim = 'A data de fim não pode ser anterior à de início.';
  return erros;
}
