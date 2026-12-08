// Vínculo automático venda/visita → ação (réplica de base44/shared/vinculoAcao.ts): loja + empresa + data.
export const STATUS_ATIVOS_ACAO: ReadonlySet<string> = new Set(['ativa', 'ATIVA', 'ATIVO', 'EM_ANDAMENTO']);

export interface AcaoParaVinculo {
  readonly id?: string | null;
  readonly nome?: string | null;
  readonly status?: string | null;
  readonly cliente_id?: string | null;
  readonly empresa_id?: string | null;
  readonly lojas_nomes?: readonly (string | null | undefined)[] | null;
  readonly data_inicio?: string | null;
  readonly data_fim?: string | null;
}
export interface PedidoDerivacao {
  readonly acoes: readonly AcaoParaVinculo[];
  readonly lojaNome: string;
  readonly empresaId: string;
  readonly data: string; // AAAA-MM-DD
}
export interface ResultadoDerivacao { readonly acao_id: string; readonly acao_nome: string }

const dia = (v: string | null | undefined): string => String(v ?? '').slice(0, 10);
const nomesDe = (a: AcaoParaVinculo): string[] =>
  Array.isArray(a.lojas_nomes) ? a.lojas_nomes.map((s) => String(s ?? '').trim()).filter(Boolean) : [];
const empresaDe = (a: AcaoParaVinculo): string => String(a.cliente_id || a.empresa_id || '');
const noPeriodo = (a: AcaoParaVinculo, data: string): boolean =>
  !((a.data_inicio && data < dia(a.data_inicio)) || (a.data_fim && data > dia(a.data_fim)));

/** Ação ativa que cobre a loja na data (primeira da lista: o chamador ordena da mais recente); null = «sem ação». */
export function derivarAcaoPorLojaData({ acoes, lojaNome, empresaId, data }: PedidoDerivacao): ResultadoDerivacao | null {
  const loja = String(lojaNome ?? '').trim();
  if (acoes.length === 0 || !loja || !data) return null;
  const eid = String(empresaId ?? '');
  const achada = acoes.find((a) => {
    if (!STATUS_ATIVOS_ACAO.has(String(a.status ?? ''))) return false;
    const dela = empresaDe(a);
    if (eid && dela && dela !== eid) return false;
    return nomesDe(a).includes(loja) && noPeriodo(a, data);
  });
  return achada ? { acao_id: String(achada.id ?? ''), acao_nome: String(achada.nome ?? '') } : null;
}

/** Motivo legível de uma venda ficar sem ação. */
export function motivoSemAcao({ acoes, lojaNome, empresaId, data }: PedidoDerivacao): string {
  if (acoes.length === 0) return 'Nenhuma ação cadastrada para esta empresa.';
  const loja = String(lojaNome ?? '').trim();
  const eid = String(empresaId ?? '');
  const daEmpresa = acoes.filter((a) => empresaDe(a) === eid || !eid);
  if (daEmpresa.length === 0) return 'Nenhuma ação cadastrada para esta empresa.';
  const comLoja = daEmpresa.filter((a) => nomesDe(a).includes(loja));
  if (comLoja.length === 0) return `Nenhuma ação ativa inclui a loja "${loja}".`;
  const periodo = comLoja.filter((a) => noPeriodo(a, data));
  if (periodo.length === 0) return `A loja "${loja}" tem ações, mas nenhuma ativa na data ${data}.`;
  if (!periodo.some((a) => STATUS_ATIVOS_ACAO.has(String(a.status ?? '')))) return `A loja "${loja}" tem ações no período, mas nenhuma com status "ativa".`;
  return 'Sem correspondência.';
}
