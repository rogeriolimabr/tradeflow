// Regras puras da presença por ação (réplica de RegistroPresencaAcao / presencaAcao do Base44). Não lê nem grava nada.

export type EstadoPresencaAcao = 'CHECKIN' | 'CONCLUIDO' | 'SAIU_SEM_CONCLUIR' | 'INCOMPLETO' | 'SAIDA_ANTECIPADA';

/** Motivo de sair sem concluir: mínimo 5 letras (regra de sair_sem_concluir). */
export function erroMotivoSaida(motivo: string | null | undefined): string | null {
  return (motivo ?? '').trim().length >= 5 ? null : 'Escreva o motivo de sair sem concluir (mínimo 5 letras).';
}

/** O check-out nunca é anterior ao check-in (checkoutTimeError do Base44). */
export function erroHoraCheckout(checkinEm: string | null | undefined, checkoutEm: string): string | null {
  if (!checkinEm) return 'Faça o check-in antes do check-out.';
  const a = Date.parse(checkinEm); const b = Date.parse(checkoutEm);
  if (Number.isNaN(a) || Number.isNaN(b)) return 'Hora inválida.';
  return b < a ? 'O check-out não pode ser anterior ao check-in.' : null;
}

/** Fecho forçado pela supervisão exige justificação; o resto do check-out nunca é bloqueado (decisão do dono, 27/11 e 03/12/2026). */
export function erroForcarFecho(veEquipa: boolean, justificacao: string | null | undefined): string | null {
  if (!veEquipa) return 'Só a supervisão força o fecho de uma visita incompleta.';
  return (justificacao ?? '').trim() ? null : 'Justificação obrigatória para fechar uma visita incompleta.';
}

/** Estado do check-out: forçado → INCOMPLETO; «sair mesmo assim» → SAIU_SEM_CONCLUIR (conta para assiduidade); senão CONCLUIDO. */
export function estadoCheckout(o: { forcar: boolean; comPendencias: boolean }): EstadoPresencaAcao {
  if (o.forcar) return 'INCOMPLETO';
  return o.comPendencias ? 'SAIU_SEM_CONCLUIR' : 'CONCLUIDO';
}
