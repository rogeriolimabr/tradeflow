/** Regras puras do ecrã de Visitas de visibilidade (o servidor decide quem vê, a hora e a distância; isto só ordena e resume). */

export type VisitaVisEcra = { id: string; data?: string | null; loja_id?: string | null; status?: string | null; checkin_em?: string | null; checkout_em?: string | null; distancia_loja_m?: number | null; fora_do_raio?: boolean | null; loja_sem_referencia?: boolean | null };

/** Dia mais recente primeiro; no mesmo dia, as que ainda estão sem check-out (e não canceladas) à frente, depois a hora do check-in. */
export function ordenarVisitasVis<T extends VisitaVisEcra>(lista: readonly T[]): T[] {
  const aberta = (v: VisitaVisEcra) => (!v.checkout_em && v.status !== 'CANCELADA' ? 0 : 1);
  return [...lista].sort((a, b) => {
    const d = (b.data ?? '').localeCompare(a.data ?? '');
    if (d !== 0) return d;
    return aberta(a) - aberta(b) || (b.checkin_em ?? '').localeCompare(a.checkin_em ?? '');
  });
}

export function resumoDeVisitasVis(lista: readonly VisitaVisEcra[]): { semCheckout: number; foraDoRaio: number; semReferencia: number; total: number } {
  return {
    semCheckout: lista.filter((v) => !v.checkout_em && v.status !== 'CANCELADA').length,
    foraDoRaio: lista.filter((v) => v.fora_do_raio === true).length,
    semReferencia: lista.filter((v) => v.loja_sem_referencia === true).length,
    total: lista.length,
  };
}
