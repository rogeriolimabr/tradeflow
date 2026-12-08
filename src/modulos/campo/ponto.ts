// Regras puras do ponto digital (réplica de PontoDigital.jsx e anularFaltaPonto do Base44).

export interface PontoAnulacao {
  tipo?: string | null;
  anulado?: boolean | null;
  motivo_anulacao?: string | null;
}

/** Só a equipa marca faltas/folgas/férias; o próprio colaborador regista apenas ponto normal (Base44: check-in = NORMAL). */
export function tipoPermitido(veEquipa: boolean, tipo: string | null | undefined): string | null {
  if (veEquipa) return null;
  if (tipo && tipo !== 'NORMAL') return 'Só a supervisão marca faltas, folgas, férias ou atestados.';
  return null;
}

/**
 * Anulação (anularFaltaPonto): só faltas (tipo FALTA); motivo obrigatório; já anulada não se anula
 * outra vez e a anulação não se desfaz. Devolve o erro por campo ou null.
 */
export function erroAnulacao(atual: PontoAnulacao | null, final: PontoAnulacao): { campo: string; texto: string } | null {
  if (atual?.anulado && !final.anulado) return { campo: 'anulado', texto: 'A anulação não se desfaz.' };
  if (atual?.anulado && final.anulado && (final.motivo_anulacao ?? '') !== (atual.motivo_anulacao ?? '')) {
    return { campo: 'motivo_anulacao', texto: 'Esta falta já está anulada.' };
  }
  if (!atual?.anulado && final.anulado) {
    if (final.tipo !== 'FALTA') return { campo: 'anulado', texto: 'Apenas faltas (tipo Falta) podem ser anuladas.' };
    if (!(final.motivo_anulacao ?? '').trim()) return { campo: 'motivo_anulacao', texto: 'Motivo é obrigatório para anular uma falta.' };
  }
  return null;
}

/** A anulação é nova neste gravar (carimbar quem/quando). */
export const anulacaoNova = (atual: PontoAnulacao | null, final: PontoAnulacao): boolean => !atual?.anulado && !!final.anulado;
