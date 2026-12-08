// Ações de campo (réplica de Acao do Base44): regras puras.
export const STATUS_ACAO = ['rascunho', 'planeamento', 'ativa', 'concluida', 'cancelada'] as const;

/** ROI (%) = (receita − custo) / custo × 100; sem custo não há ROI (0), como no Base44. Arredondado a 2 casas. */
export function calcularRoi(receitaKz: number, custoKz: number): number {
  if (!(custoKz > 0)) return 0;
  return Math.round(((receitaKz - custoKz) / custoKz) * 10000) / 100;
}

/** Erros por campo de uma ação (nome, período, percentagens). */
// tipo-unknown: registo ainda não validado vindo do pedido
export function validarAcao(a: { nome?: unknown; data_inicio?: unknown; data_fim?: unknown }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (String(a.nome ?? '').trim() === '') erros.nome = 'Indique o nome da ação.';
  const ini = String(a.data_inicio ?? '');
  const fim = String(a.data_fim ?? '');
  if (ini && fim && fim < ini) erros.data_fim = 'A data de fim não pode ser anterior à de início.';
  return erros;
}

/** Totais da ação a partir das despesas (réplica de gerirAcao 'despesa'): orçamento = Σ planeado, custo real = Σ realizado. */
// tipo-unknown: valores lidos da base, validados com Number
export function totaisDespesas(despesas: ReadonlyArray<Readonly<Record<string, unknown>>>): { orcamento_total: number; custo_real_total: number } {
  // tipo-unknown: valor lido da base
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    orcamento_total: despesas.reduce((s, d) => s + n(d['valor_planejado']), 0),
    custo_real_total: despesas.reduce((s, d) => s + n(d['valor_realizado']), 0),
  };
}

/** Custo previsto de um membro da equipa (réplica de TabEquipa): custo/dia × dias (fim − início, no mínimo 1; sem as duas datas, 1 dia). */
export function custoPrevistoMembro(custoDia: number, inicio: string, fim: string): number {
  const dias = inicio && fim ? Math.max(1, Math.round((Date.parse(fim) - Date.parse(inicio)) / 86_400_000)) : 1;
  return (Number.isFinite(custoDia) ? custoDia : 0) * dias;
}

/** Custo total de um material (réplica de TabMateriais): quantidade necessária × custo unitário (Kz inteiros). */
export function custoTotalMaterial(qtdNecessaria: number, custoUnitario: number): number {
  const q = Number.isFinite(qtdNecessaria) ? qtdNecessaria : 0;
  const c = Number.isFinite(custoUnitario) ? custoUnitario : 0;
  return q * c;
}

export type KpiAcao = { nome: string; meta: number; atual: number; unidade: string };

/** KPIs da ação (réplica de Acao.kpis / aba KPIs): até 30; nome obrigatório (≤ 100), meta e atual números ≥ 0, unidade ≤ 20 (omissão «unid.»). */
// tipo-unknown: texto JSON vindo do pedido, validado item a item
export function lerKpis(texto: unknown): { kpis: KpiAcao[] } | { erro: string } {
  let bruto: unknown; // tipo-unknown: JSON ainda não validado
  try { bruto = JSON.parse(String(texto ?? '[]')); } catch { return { erro: 'Lista de KPIs inválida.' }; }
  if (!Array.isArray(bruto)) return { erro: 'Lista de KPIs inválida.' };
  if (bruto.length > 30) return { erro: 'No máximo 30 KPIs por ação.' };
  const kpis: KpiAcao[] = [];
  for (const item of bruto as unknown[]) { // tipo-unknown: item do JSON
    if (typeof item !== 'object' || item === null) return { erro: 'Lista de KPIs inválida.' };
    const k = item as Record<string, unknown>; // tipo-unknown: campos do item
    const nome = String(k['nome'] ?? '').trim();
    if (nome === '') return { erro: 'Cada KPI precisa de nome.' };
    if (nome.length > 100) return { erro: 'Nome de KPI demasiado longo (máx. 100).' };
    const meta = Number(k['meta'] ?? 0);
    const atual = Number(k['atual'] ?? 0);
    if (!Number.isFinite(meta) || meta < 0 || !Number.isFinite(atual) || atual < 0) return { erro: 'Meta e atual do KPI têm de ser números ≥ 0.' };
    const unidade = String(k['unidade'] ?? '').trim() || 'unid.';
    if (unidade.length > 20) return { erro: 'Unidade de KPI demasiado longa (máx. 20).' };
    kpis.push({ nome, meta, atual, unidade });
  }
  return { kpis };
}
