// Regras puras dos vencimentos (réplica de RegistroVencimentos do Base44: calcularDias/calcularStatus).
import { vazio } from '../../nucleo/texto.ts';

export type EstadoVencimento = 'ok' | 'atencao_30d' | 'alerta_15d' | 'vencido' | 'resolvido';

/** Dias inteiros entre hoje (AAAA-MM-DD) e a validade; negativo = já vencido. */
export function diasParaVencer(validade: string, hoje: string): number {
  return Math.floor((Date.parse(`${validade}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);
}

/** <0 vencido; ≤15 alerta; ≤30 atenção; senão ok (limites iguais ao Base44). */
export function estadoPorDias(dias: number): Exclude<EstadoVencimento, 'resolvido'> {
  if (dias < 0) return 'vencido';
  if (dias <= 15) return 'alerta_15d';
  if (dias <= 30) return 'atencao_30d';
  return 'ok';
}

// tipo-unknown: o corpo vem de fora; só se lê vazio/número
export function validarVencimento(r: { produto_id?: unknown; produto_nome?: unknown; data_validade?: unknown; quantidade?: unknown }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (vazio(r.produto_id) && vazio(r.produto_nome)) erros.produto_id = 'Indique o produto (catálogo ou nome).';
  if (vazio(r.data_validade)) erros.data_validade = 'Indique a data de validade.';
  if (!vazio(r.quantidade) && !(Number(r.quantidade) > 0)) erros.quantidade = 'A quantidade tem de ser maior que zero.';
  return erros;
}
