/** Regras puras do ecrã de Destaques e selos do campo (o servidor decide o que cada pessoa vê; isto só ordena e resume para mostrar). */

export type DestaqueEcra = { id: string; dia?: string | null; tipo?: string | null; pessoa_nome?: string | null; loja_nome?: string | null; acao_nome?: string | null; motivo?: string | null; pontos?: number | null };
export type SeloEcra = { id: string; selo_nome?: string | null; referencia_nome?: string | null; acao_nome?: string | null; periodo_key?: string | null; estado?: string | null; pontos?: number | null };

export const ROTULO_ESTADO_SELO: Record<string, string> = { APROVADO: 'Aprovado', PENDENTE: 'Por decidir', RECUSADO: 'Recusado' };

/** Dia mais recente primeiro; no mesmo dia, a promotora antes da loja. */
export function ordenarDestaques<T extends DestaqueEcra>(destaques: readonly T[]): T[] {
  return [...destaques].sort((a, b) => (b.dia ?? '').localeCompare(a.dia ?? '') || (a.tipo === 'PROMOTORA' ? 0 : 1) - (b.tipo === 'PROMOTORA' ? 0 : 1));
}

export function resumoDeDestaques(destaques: readonly DestaqueEcra[]): { promotoras: number; lojas: number; pontos: number } {
  return {
    promotoras: destaques.filter((d) => d.tipo === 'PROMOTORA').length,
    lojas: destaques.filter((d) => d.tipo === 'LOJA').length,
    pontos: destaques.filter((d) => d.tipo === 'PROMOTORA').reduce((s, d) => s + (Number.isFinite(Number(d.pontos)) ? Number(d.pontos) : 0), 0),
  };
}

/** Selos por decidir primeiro, depois o dia mais recente. */
export function ordenarSelos<T extends SeloEcra>(selos: readonly T[]): T[] {
  const peso = (s: SeloEcra) => (s.estado === 'PENDENTE' ? 0 : 1);
  return [...selos].sort((a, b) => peso(a) - peso(b) || (b.periodo_key ?? '').localeCompare(a.periodo_key ?? ''));
}

export function resumoDeSelos(selos: readonly SeloEcra[]): { porDecidir: number; aprovados: number; recusados: number } {
  return {
    porDecidir: selos.filter((s) => s.estado === 'PENDENTE').length,
    aprovados: selos.filter((s) => s.estado === 'APROVADO').length,
    recusados: selos.filter((s) => s.estado === 'RECUSADO').length,
  };
}
