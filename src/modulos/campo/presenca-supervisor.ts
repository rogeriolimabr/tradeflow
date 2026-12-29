// Regras puras da presença diária do supervisor/coordenador (réplica de presencaSupervisorCampo do Base44: checkin e checkout).

/** Hora «HH:MM» de Luanda (UTC+1) de um instante. */
export function horaDeLuanda(instante: Date = new Date()): string {
  return new Date(instante.getTime() + 3600000).toISOString().slice(11, 16);
}

/** Pendências do check-out: até 20 textos de 300 letras, sem vazios (o Base44 cortava cada uma a 300). */
export function limparPendencias(bruto: unknown): string[] { // tipo-unknown: texto JSON vindo do cliente, validado aqui
  let lista: unknown = bruto;
  if (typeof bruto === 'string') { try { lista = JSON.parse(bruto); } catch { return []; } }
  if (!Array.isArray(lista)) return [];
  return lista.map((p) => String(p ?? '').trim().slice(0, 300)).filter((p) => p !== '').slice(0, 20);
}

/** Erro do check-out: só hoje, só depois do check-in e uma só vez. null = pode fechar. */
export function erroCheckOutSupervisor(o: { data: string; hoje: string; checkinEm: string | null | undefined; checkoutEm: string | null | undefined }): { status: number; erro: string } | null {
  if (!o.checkinEm || o.data !== o.hoje) return { status: 400, erro: 'Sem check-in registado hoje. Faz o check-in primeiro.' };
  if (o.checkoutEm) return { status: 400, erro: 'Check-out já registado hoje.' };
  return null;
}

/** «O meu dia» (réplica de meu_dia): pendências do dia, na ordem do Base44. */
export function pendenciasDoMeuDia(o: {
  checkinEm: string | null | undefined; checkoutEm: string | null | undefined;
  lojasPorVisitar: number; atividadesPendentes: number; faturasEmRevisao: number;
}): string[] {
  const p: string[] = [];
  if (!o.checkinEm) p.push('Sem check-in registado');
  if (o.checkinEm && !o.checkoutEm) p.push('Sem check-out');
  if (o.lojasPorVisitar > 0) p.push(`${o.lojasPorVisitar} loja(s) por visitar`);
  if (o.atividadesPendentes > 0) p.push(`${o.atividadesPendentes} atividade(s) do roteiro por concluir`);
  if (o.faturasEmRevisao > 0) p.push(`${o.faturasEmRevisao} fatura(s) em revisão`);
  return p;
}

/** Os 30 dias anteriores a `hoje` (AAAA-MM-DD), do mais recente para o mais antigo, sem hoje (réplica de dias_anteriores). */
export function trintaDiasAnteriores(hoje: string): string[] {
  const base = Date.parse(`${hoje}T00:00:00Z`);
  if (Number.isNaN(base)) return [];
  return Array.from({ length: 30 }, (_, i) => new Date(base - (i + 1) * 86400000).toISOString().slice(0, 10));
}

export type DiaAnteriorSupervisor = {
  data: string; entrada: string; saida: string; checkin_loja: string; checkout_loja: string;
  lojas_visitadas: string[]; lojas_falhadas: string[]; atividades_concluidas: number; atividades_total: number; pendencias: string[];
};

/** Resumo de um dia anterior; null se não houve atividade (sem check-in, sem lojas visitadas e sem atividades concluídas). */
export function resumoDiaAnterior(o: {
  data: string;
  presenca: { checkin_em?: string | null; checkin_hora?: string | null; checkout_hora?: string | null; checkin_loja?: string | null; checkout_loja?: string | null; pendencias_json?: unknown } | null; // tipo-unknown: JSON do campo, limpo por limparPendencias
  lojasVisitadas: readonly string[]; lojasFalhadas: readonly string[]; atividadesConcluidas: number; atividadesTotal: number;
}): DiaAnteriorSupervisor | null {
  const p = o.presenca;
  if (!p?.checkin_em && o.lojasVisitadas.length === 0 && o.atividadesConcluidas === 0) return null;
  return {
    data: o.data, entrada: p?.checkin_hora ?? '', saida: p?.checkout_hora ?? '', checkin_loja: p?.checkin_loja ?? '', checkout_loja: p?.checkout_loja ?? '',
    lojas_visitadas: [...o.lojasVisitadas], lojas_falhadas: [...o.lojasFalhadas],
    atividades_concluidas: o.atividadesConcluidas, atividades_total: o.atividadesTotal, pendencias: limparPendencias(p?.pendencias_json),
  };
}

export type LinhaPainelSupervisao = {
  colaborador_id: string; nome: string; funcao: string; checkin_hora: string; checkout_hora: string; checkin_loja: string; checkout_loja: string;
  lojas_total: number; lojas_visitadas: number; pendencias: string[];
};

/** Ordem do painel (réplica de painel): sem check-in primeiro, depois por nome. */
export function ordenarPainelSupervisao<T extends { nome: string; checkin_hora: string }>(linhas: readonly T[]): T[] {
  return [...linhas].sort((a, b) => (!a.checkin_hora && b.checkin_hora ? -1 : a.checkin_hora && !b.checkin_hora ? 1 : a.nome.localeCompare(b.nome)));
}
