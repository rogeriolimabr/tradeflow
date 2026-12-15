/** Regras puras do ecrã dos participantes de voucher (o servidor decide validade, anulação e números; isto só ordena e resume). */

export type ParticipanteVoucherEcra = { id: string; estado_troca: string; nome_completo?: string | null; telefone?: string | null; loja_nome?: string | null; acao_nome?: string | null; promotora_nome?: string | null; qtd_vouchers?: number | null; qtd_embalagens?: number | null; prova_entrega?: boolean | null; editado_supervisor?: boolean | null; numero_factura?: string | null; data?: string | null; motivo_anulacao?: string | null };

export const ROTULO_ESTADO_VOUCHER: Record<string, string> = { EM_REVISAO: 'Em revisão', VALIDA: 'Válida', ANULADA: 'Anulada' };

const PESO: Record<string, number> = { EM_REVISAO: 0, VALIDA: 1, ANULADA: 2 };
const inteiro = (v: number | null | undefined): number => (Number.isFinite(Number(v)) && v != null ? Math.max(0, Math.round(Number(v))) : 0);

/** Em revisão primeiro; dentro do estado, o dia mais recente e o nome. */
export function ordenarParticipantes<T extends ParticipanteVoucherEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (PESO[a.estado_troca] ?? 9) - (PESO[b.estado_troca] ?? 9) || (b.data ?? '').localeCompare(a.data ?? '') || (a.nome_completo ?? '').localeCompare(b.nome_completo ?? '', 'pt'));
}

/** Os vouchers só contam nas trocas válidas (em revisão ainda não, anuladas nunca). */
export function resumoDeParticipantes(lista: readonly ParticipanteVoucherEcra[]): { emRevisao: number; validas: number; anuladas: number; vouchersValidos: number; semProvaDeEntrega: number; corrigidosPelaSupervisao: number } {
  const validas = lista.filter((p) => p.estado_troca === 'VALIDA');
  return {
    emRevisao: lista.filter((p) => p.estado_troca === 'EM_REVISAO').length,
    validas: validas.length,
    anuladas: lista.filter((p) => p.estado_troca === 'ANULADA').length,
    vouchersValidos: validas.reduce((t, p) => t + inteiro(p.qtd_vouchers), 0),
    semProvaDeEntrega: lista.filter((p) => p.estado_troca !== 'ANULADA' && p.prova_entrega !== true).length,
    corrigidosPelaSupervisao: lista.filter((p) => p.editado_supervisor === true).length,
  };
}
