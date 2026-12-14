// Regras puras do reconhecimento entre colegas (réplica de reconhecimentoPeerCampo do Base44). Não lê nem grava nada.

export const LIMITE_RECONHECIMENTOS_DIA = 5;

/** Erros por campo ao dar um reconhecimento: colega, selo e motivo obrigatórios; ninguém se reconhece a si próprio. */
export function errosReconhecimento(o: { deId: string; paraId: string; seloCodigo: string; motivo: string }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!o.paraId.trim()) erros.para_colaborador_id = 'Indique o colega.';
  else if (o.paraId === o.deId) erros.para_colaborador_id = 'Não pode reconhecer-se a si próprio.';
  if (!o.seloCodigo.trim()) erros.selo_codigo = 'Indique o selo.';
  if (!o.motivo.trim()) erros.motivo = 'Indique o motivo do reconhecimento.';
  return erros;
}

/** Erro (texto) se a pessoa já deu o máximo de reconhecimentos no dia ou repete colega + selo no mesmo dia; null se pode. */
export function erroLimiteReconhecimento(hoje: ReadonlyArray<{ para: string; selo: string }>, novo: { para: string; selo: string }): string | null {
  if (hoje.length >= LIMITE_RECONHECIMENTOS_DIA) return `Já reconheceu ${LIMITE_RECONHECIMENTOS_DIA} colegas hoje. Amanhã pode reconhecer mais.`;
  if (hoje.some((r) => r.para === novo.para && r.selo === novo.selo)) return 'Já reconheceu este colega com este selo hoje.';
  return null;
}
