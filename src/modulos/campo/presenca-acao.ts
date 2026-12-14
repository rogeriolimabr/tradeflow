// Regras puras da presença por ação (réplica de RegistroPresencaAcao / presencaAcao do Base44). Não lê nem grava nada.

export type EstadoPresencaAcao = 'CHECKIN' | 'CONCLUIDO' | 'SAIU_SEM_CONCLUIR' | 'INCOMPLETO' | 'SAIDA_ANTECIPADA' | 'PENDENTE_APROVACAO' | 'APROVADO' | 'CONTESTADO';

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
export function estadoCheckout(o: { forcar: boolean; comPendencias: boolean; exigeAprovacao?: boolean }): EstadoPresencaAcao {
  if (o.forcar) return 'INCOMPLETO';
  if (o.comPendencias) return 'SAIU_SEM_CONCLUIR';
  return o.exigeAprovacao ? 'PENDENTE_APROVACAO' : 'CONCLUIDO';
}

/** Decidir a aprovação (réplica de decidir_aprovacao): só a supervisão, uma só vez; contestar exige motivo; aprovar exige check-out válido. */
export function erroDecidirPresenca(o: { veEquipa: boolean; estado: string | null | undefined; decisao: 'APROVADO' | 'CONTESTADO'; motivo: string | null | undefined; checkinEm: string | null | undefined; checkoutEm: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão valida presenças.' };
  if (o.estado !== 'PENDENTE_APROVACAO') return { status: 409, erro: 'Este registo já foi decidido.' };
  if (o.decisao === 'CONTESTADO') return (o.motivo ?? '').trim() ? null : { status: 422, erro: 'Motivo obrigatório.' };
  const h = erroHoraCheckout(o.checkinEm, o.checkoutEm ?? '');
  return h ? { status: 409, erro: h } : null;
}

/** Reverter um check-out por engano: só a supervisão, com motivo (mínimo 5 letras), uma só vez, e só se houver check-out (réplica de reverter_checkout). */
export function erroReverterCheckout(o: { veEquipa: boolean; checkoutEm: string | null | undefined; jaRevertido: boolean; motivo: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão reverte um check-out.' };
  if ((o.motivo ?? '').trim().length < 5) return { status: 422, erro: 'Motivo obrigatório (mínimo 5 letras).' };
  if (!o.checkoutEm) return { status: 409, erro: 'Esta presença não tem check-out para reverter.' };
  if (o.jaRevertido) return { status: 409, erro: 'Este check-out já foi revertido.' };
  return null;
}

/** Fechar a visita de véspera: só uma visita ainda aberta (CHECKIN) de um dia anterior a hoje (réplica de fechar_dia_anterior). */
export function erroFecharDiaAnterior(o: { estado: string | null | undefined; dia: string | null | undefined; hoje: string }): string | null {
  if (o.estado !== 'CHECKIN') return 'Esta visita já está fechada.';
  if (!o.dia || o.dia >= o.hoje) return 'Não há visita aberta de dias anteriores para fechar.';
  return null;
}

export type OrigemFotoCheckin = 'CAMARA_DIRETA' | 'OFFLINE' | 'SEM_FOTO_FALHA';

/** Origem da foto no check-in: com foto vale o que a app disse (OFFLINE ou câmara); pendente = OFFLINE; sem foto e com motivo = falha; senão câmara. O check-in nunca é bloqueado. */
export function origemFotoCheckin(o: { temFoto: boolean; pendente: boolean; origemDita: string | null | undefined; motivoSemFoto: string | null | undefined }): OrigemFotoCheckin {
  if (o.temFoto) return o.origemDita === 'OFFLINE' ? 'OFFLINE' : 'CAMARA_DIRETA';
  if (o.pendente) return 'OFFLINE';
  return (o.motivoSemFoto ?? '').trim() ? 'SEM_FOTO_FALHA' : 'CAMARA_DIRETA';
}

/** Anexar a foto pendente do check-in: só se a foto está pendente e foi indicada. */
export function erroAnexarFotoCheckin(o: { pendente: boolean; foto: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.pendente) return { status: 409, erro: 'Esta presença não tem foto de check-in pendente.' };
  if (!(o.foto ?? '').trim()) return { status: 422, erro: 'Indique a foto do check-in.' };
  return null;
}

/** Regularizar o ponto a partir da visita do diário: só a supervisão; a visita tem de ter check-in e ação (réplica de regularizarPontoCampo; no Base44 a ação podia faltar, aqui a presença exige-a). */
export function erroRegularizarPonto(o: { veEquipa: boolean; checkinEm: string | null | undefined; acaoId: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Sem permissão para regularizar ponto.' };
  if (!o.checkinEm) return { status: 409, erro: 'A visita não tem check-in para regularizar.' };
  if (!o.acaoId) return { status: 422, erro: 'A visita não tem ação: não há ponto para regularizar.' };
  return null;
}
