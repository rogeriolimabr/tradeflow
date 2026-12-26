/** Regras puras do ecrã de Resumo das visitas à loja (o servidor calcula saúde, alertas e pontos e decide quem valida; isto só ordena e resume). */

export type VisitaLojaEcra = {
  id: string;
  ponto?: string | null;
  acao_nome?: string | null;
  data?: string | null;
  status?: string | null;
  relatorio_completo?: boolean | null;
  relatorio_incompleto_motivo?: string | null;
  indice_saude?: number | null;
  itens_em_rutura?: number | null;
  stock_total?: number | null;
  pontos_ganhos?: number | null;
  alertas?: string | null;
};

export const ROTULO_ESTADO_VISITA: Record<string, string> = { ENVIADO: 'Enviada', CONCLUIDO: 'Concluída', VALIDADO: 'Validada' };

// Por validar primeiro: concluídas à espera da supervisão, depois enviadas (ainda sem fecho), depois validadas.
const ORDEM: Record<string, number> = { CONCLUIDO: 0, ENVIADO: 1, VALIDADO: 2 };

/** Dentro do estado, o dia mais recente à frente. */
export function ordenarVisitasLoja<T extends VisitaLojaEcra>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (ORDEM[a.status ?? ''] ?? 3) - (ORDEM[b.status ?? ''] ?? 3) || (b.data ?? '').localeCompare(a.data ?? ''));
}

export function resumoDeVisitasLoja(lista: readonly VisitaLojaEcra[]): { total: number; porValidar: number; relatorioIncompleto: number; comRutura: number } {
  return {
    total: lista.length,
    porValidar: lista.filter((v) => v.status === 'CONCLUIDO').length,
    relatorioIncompleto: lista.filter((v) => v.status !== 'VALIDADO' && v.relatorio_completo === false).length,
    comRutura: lista.filter((v) => Number(v.itens_em_rutura) > 0).length,
  };
}
