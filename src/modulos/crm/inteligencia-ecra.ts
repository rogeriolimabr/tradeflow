/** Regras puras do ecrã de Inteligência de mercado (só lê e resume; o servidor decide o que se grava e quem vê). */
export type ObservacaoEcra = {
  id: string;
  produto_concorrente: string;
  loja?: string | null;
  marca_concorrente?: string | null;
  impacto?: string | null;
  promocao?: string | null;
  ruptura?: boolean | null;
  ponto_extra?: boolean | null;
  preco_observado?: number | null;
  diferenca_preco_pct?: number | null;
  data_expira?: string | null;
  status?: string | null;
  arquivado?: boolean;
};

export const ORDEM_IMPACTO = ['CRITICO', 'ALTO', 'MEDIO', 'BAIXO'] as const;
const PESO: Record<string, number> = { CRITICO: 0, ALTO: 1, MEDIO: 2, BAIXO: 3 };

/** Observação em vigor: ativa, não arquivada e (se tem validade) ainda não expirada. */
export function observacaoVigente(o: ObservacaoEcra, agora: Date): boolean {
  if (o.arquivado || (o.status ?? 'ATIVO') !== 'ATIVO') return false;
  if (!o.data_expira) return true;
  const t = Date.parse(o.data_expira);
  return Number.isNaN(t) || t > agora.getTime();
}

/** Vigentes, do impacto mais grave para o menos grave; a igualdade fica por maior diferença de preço e depois pela ordem recebida. */
export function observacoesOrdenadas(lista: readonly ObservacaoEcra[], agora: Date): ObservacaoEcra[] {
  return lista
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => observacaoVigente(o, agora))
    .sort((a, b) => (PESO[a.o.impacto ?? ''] ?? 4) - (PESO[b.o.impacto ?? ''] ?? 4) || (b.o.diferenca_preco_pct ?? -Infinity) - (a.o.diferenca_preco_pct ?? -Infinity) || a.i - b.i)
    .map(({ o }) => o);
}

export type ResumoInteligencia = { total: number; porImpacto: Array<{ impacto: string; total: number }>; maisBaratos: number; comPromocao: number; rupturas: number; pontosExtra: number };

/** Contagens do topo do ecrã (sobre as observações vigentes): por impacto, concorrente mais barato, promoção ativa/possível, ruptura e ponto extra. */
export function resumirInteligencia(lista: readonly ObservacaoEcra[], agora: Date): ResumoInteligencia {
  const v = lista.filter((o) => observacaoVigente(o, agora));
  return {
    total: v.length,
    porImpacto: ORDEM_IMPACTO.map((impacto) => ({ impacto, total: v.filter((o) => o.impacto === impacto).length })).filter((x) => x.total > 0),
    maisBaratos: v.filter((o) => (o.diferenca_preco_pct ?? 0) > 0).length,
    comPromocao: v.filter((o) => o.promocao === 'CONFIRMADA' || o.promocao === 'POSSIVEL').length,
    rupturas: v.filter((o) => o.ruptura === true).length,
    pontosExtra: v.filter((o) => o.ponto_extra === true).length,
  };
}
