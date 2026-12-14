// Regras puras da inteligência de mercado (réplica de analisarConcorrenciaVisual do Base44, passos 3–5):
// diferença de preço face ao nosso produto comparável, impacto, motivos e ação sugerida.

export type ObservacaoPreco = {
  preco_observado?: number | null;
  promocao?: string | null;
  ponto_extra?: boolean | null;
  facings?: number | null;
  ruptura?: boolean | null;
};

export type Impacto = 'BAIXO' | 'MEDIO' | 'ALTO' | 'CRITICO';

/** (nosso − observado) / nosso, em % inteira; positivo = o concorrente é mais barato. Sem preço nosso (ou 0) ou sem observado → null. */
export function diferencaPrecoPct(precoNosso: number | null | undefined, precoObservado: number | null | undefined): number | null {
  if (precoObservado == null || !precoNosso || precoNosso <= 0) return null;
  return Math.round(((precoNosso - precoObservado) / precoNosso) * 100);
}

export function motivosDoImpacto(o: ObservacaoPreco, difPct: number | null): string[] {
  const m: string[] = [];
  if (difPct != null && difPct > 20) m.push('preço do concorrente muito inferior ao nosso');
  else if (difPct != null && difPct > 0) m.push('preço do concorrente inferior ao nosso');
  if (o.promocao === 'CONFIRMADA') m.push('promoção ativa identificada');
  else if (o.promocao === 'POSSIVEL') m.push('indícios de promoção');
  if (o.ponto_extra) m.push('ocupa ponto extra');
  if (o.facings && o.facings >= 4) m.push(`${o.facings} facings na gôndola`);
  if (o.ruptura) m.push('ruptura do nosso produto identificada');
  return m;
}

export function impactoDe(o: ObservacaoPreco, difPct: number | null): Impacto {
  const n = motivosDoImpacto(o, difPct).length;
  if ((difPct != null && difPct > 20 && o.promocao === 'CONFIRMADA') || n >= 3) return 'CRITICO';
  if (n >= 2) return 'ALTO';
  if (n >= 1) return 'MEDIO';
  return 'BAIXO';
}

export function acaoSugeridaDe(o: ObservacaoPreco, difPct: number | null): string {
  const a: string[] = [];
  if (difPct != null && difPct > 10) a.push('Revisar competitividade de preço nesta loja');
  if (o.promocao === 'CONFIRMADA') a.push('Acompanhar a promoção do concorrente');
  if (o.ponto_extra) a.push('Negociar exposição / ponto extra');
  if (o.ruptura) a.push('Verificar disponibilidade do nosso produto');
  if (a.length === 0) a.push('Acompanhar novamente na próxima visita');
  return a.join('; ');
}
