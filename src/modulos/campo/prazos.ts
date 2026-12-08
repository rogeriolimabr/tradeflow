// Regras puras de prazo e SLA (réplica de base44/shared/prazos.ts e atribuirResponsavelPrazo do Base44).
export type StatusPrazo = 'NO_PRAZO' | 'PROXIMO_VENCIMENTO' | 'VENCIDO';

const HORA_MS = 3600 * 1000;
/** Fuso da operação em horas face a UTC (Luanda = +1); o Base44 usava Recife (-3). */
export const FUSO_HORAS = 1;

/** SLA em horas por prioridade (Base44, aprovado a 14/10/2026): crítica 4 h, alta 48 h, média 120 h, baixa 168 h; omissão 24 h. */
export function slaHoras(prioridade: string | null | undefined): number {
  switch (prioridade) {
    case 'CRITICA': return 4;
    case 'ALTA': return 48;
    case 'MEDIA': return 120;
    case 'BAIXA': return 168;
    default: return 24;
  }
}

/** Prazo de uma ocorrência: criação + SLA da prioridade. */
export const prazoOcorrencia = (agora: Date, prioridade: string | null | undefined): string =>
  new Date(agora.getTime() + slaHoras(prioridade) * HORA_MS).toISOString();

/** Prazo da execução a corrigir no check diário: hoje às 18:00; criado a partir das 16:00 → amanhã às 12:00 (hora local). */
export function prazoCheckDiario(agora: Date, fuso: number = FUSO_HORAS): string {
  const local = new Date(agora.getTime() + fuso * HORA_MS);
  const dia = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const [deslocamentoDia, hora] = local.getUTCHours() >= 16 ? [1, 12] : [0, 18];
  return new Date(dia + deslocamentoDia * 24 * HORA_MS + hora * HORA_MS - fuso * HORA_MS).toISOString();
}

/** Estado do prazo: vencido se já passou, próximo se faltam ≤ 24 h, senão no prazo; null sem prazo válido. */
export function statusPrazo(prazoIso: string | null | undefined, agora: Date): StatusPrazo | null {
  if (!prazoIso) return null;
  const p = Date.parse(prazoIso);
  if (!Number.isFinite(p)) return null;
  if (p < agora.getTime()) return 'VENCIDO';
  return p <= agora.getTime() + 24 * HORA_MS ? 'PROXIMO_VENCIMENTO' : 'NO_PRAZO';
}

/** Linha da tabela de SLA configurável (SlaConfig do Base44). `categoria` = tipo da ocorrência. */
export interface SlaConfigLinha {
  entidade?: string | null;
  categoria?: string | null;
  prioridade?: string | null;
  sla_horas?: number | null;
  ativo?: boolean | number | null;
  arquivado?: boolean | number | null;
  empresa_id?: string | null;
}

/**
 * SLA em horas: configuração ativa da empresa (por tipo, senão por prioridade) > padrão da prioridade.
 * Crítica nunca passa de 4 h (regra aprovada a 14/10/2026). Nota: o Base44 tinha um defeito (24 h por omissão
 * fazia `alta || 48` nunca valer 48); aqui, sem configuração, valem os padrões da prioridade.
 */
export function slaConfigurado(
  configs: readonly SlaConfigLinha[],
  { entidade, empresaId, tipo, prioridade }: { entidade: string; empresaId?: string | null; tipo?: string | null; prioridade?: string | null },
): number {
  const ativas = configs.filter((c) => c.entidade === entidade && c.ativo && !c.arquivado && (!empresaId || c.empresa_id === empresaId) && Number(c.sla_horas) > 0);
  const cfg = ativas.find((c) => c.categoria && c.categoria === tipo) ?? ativas.find((c) => !c.categoria && c.prioridade && c.prioridade === prioridade);
  const horas = cfg ? Number(cfg.sla_horas) : slaHoras(prioridade);
  return prioridade === 'CRITICA' ? Math.min(horas, 4) : horas;
}

export interface PessoaLinha { id: string; funcao?: string | null; status?: string | null; supervisor_id?: string | null; arquivado?: boolean | number | null }

/**
 * Responsável automático (Base44: atribuirResponsavelPrazo): supervisor da loja; senão o supervisor direto de
 * quem reportou. Só conta colaborador ativo e não arquivado; sem ninguém → null (fica por atribuir).
 */
export function responsavelAutomatico(
  loja: { supervisor_id?: string | null } | null | undefined,
  reportou: { supervisor_id?: string | null } | null | undefined,
  colaboradores: readonly PessoaLinha[],
): string | null {
  const ativo = (id: string | null | undefined): string | null => {
    if (!id) return null;
    const c = colaboradores.find((x) => x.id === id);
    return c && !c.arquivado && (c.status ?? 'ATIVO') === 'ATIVO' ? c.id : null;
  };
  const direto = ativo(loja?.supervisor_id) ?? ativo(reportou?.supervisor_id);
  if (direto) return direto;
  // Último recurso (Base44, passo 4): qualquer colaborador ativo da empresa com função de supervisor (o primeiro por id, para ser estável).
  const chefes = colaboradores.filter((c) => /supervisor/i.test(String(c.funcao ?? '')) && ativo(c.id)).map((c) => c.id).sort();
  return chefes[0] ?? null;
}

/** Evidência exigida para enviar a resolução, por tipo de ocorrência (regra EVIDENCIA_POR_TIPO do Base44, Ocorrencias.jsx). */
export type ItemEvidencia = 'FOTO' | 'DESCRICAO_ACAO' | 'STOCK_ATUALIZADO' | 'QUANTIDADE';
const EVIDENCIA_POR_TIPO: Record<string, ItemEvidencia[]> = {
  RUPTURA: ['FOTO', 'DESCRICAO_ACAO', 'STOCK_ATUALIZADO', 'QUANTIDADE'],
  STOCK: ['FOTO', 'STOCK_ATUALIZADO', 'DESCRICAO_ACAO'],
  VALIDADE: ['FOTO', 'QUANTIDADE', 'DESCRICAO_ACAO'],
  PRECO: ['FOTO', 'DESCRICAO_ACAO'],
  MATERIAL_POP: ['FOTO', 'DESCRICAO_ACAO'],
  PROBLEMA_LOJA: ['FOTO', 'DESCRICAO_ACAO'],
  ATRASO: ['DESCRICAO_ACAO'],
  OUTRO: ['DESCRICAO_ACAO'],
};
export function evidenciaExigida(tipo: unknown): ItemEvidencia[] { // tipo-unknown: tipo vindo do registo gravado, validado a seguir
  return EVIDENCIA_POR_TIPO[String(tipo)] ?? ['FOTO', 'DESCRICAO_ACAO'];
}
/** Itens de evidência que ainda faltam (texto vazio, ou número em falta). Mensagens como no Base44. */
export function evidenciaEmFalta(tipo: unknown, ev: { foto?: unknown; descricao?: unknown; stock?: unknown; quantidade?: unknown }): Partial<Record<ItemEvidencia, string>> { // tipo-unknown: valor de formulário, só se testa se está vazio
  const falta: Partial<Record<ItemEvidencia, string>> = {};
  const vazio = (v: unknown) => v === null || v === undefined || String(v).trim() === ''; // tipo-unknown: valor de formulário, só se testa se está vazio
  for (const item of evidenciaExigida(tipo)) {
    if (item === 'FOTO' && vazio(ev.foto)) falta.FOTO = 'Foto obrigatória';
    if (item === 'DESCRICAO_ACAO' && vazio(ev.descricao)) falta.DESCRICAO_ACAO = 'Descreva a ação realizada';
    if (item === 'STOCK_ATUALIZADO' && vazio(ev.stock)) falta.STOCK_ATUALIZADO = 'Stock atualizado obrigatório';
    if (item === 'QUANTIDADE' && vazio(ev.quantidade)) falta.QUANTIDADE = 'Quantidade obrigatória';
  }
  return falta;
}
