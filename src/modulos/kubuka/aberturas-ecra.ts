/** Regras puras do ecrã das aberturas de stock (só leitura; aplicar o lote faz-se pela ação do recurso `kubuka_aberturas_stock`). */
export type AberturaEcra = { id: string; lote_id?: string | null; data_referencia?: string | null; total_un?: number | string | null; status?: string | null; is_teste?: boolean | null; linhas_total?: number | string | null; linhas_aplicadas?: number | string | null; arquivado?: boolean };

const num = (v: number | string | null | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const viva = (a: AberturaEcra) => !a.arquivado;

export type ResumoAberturas = { lotes: number; porAplicar: number; aplicados: number; comFalha: number; unidadesAplicadas: number };

/** Lotes por estado e unidades dos lotes aplicados (lotes de teste ficam de fora das unidades). */
export function resumirAberturas(aberturas: readonly AberturaEcra[]): ResumoAberturas {
  const v = aberturas.filter(viva);
  const ap = v.filter((a) => a.status === 'CONCLUIDA');
  return {
    lotes: v.length,
    porAplicar: v.filter((a) => a.status === 'NAO_APLICADO').length,
    aplicados: ap.length,
    comFalha: v.filter((a) => a.status !== 'NAO_APLICADO' && a.status !== 'CONCLUIDA').length,
    unidadesAplicadas: ap.filter((a) => !a.is_teste).reduce((s, a) => s + num(a.total_un), 0),
  };
}

/** Lotes ordenados: por aplicar primeiro, depois pela data de referência mais recente. */
export function ordenarAberturas(aberturas: readonly AberturaEcra[]): AberturaEcra[] {
  const r = (a: AberturaEcra) => (a.status === 'NAO_APLICADO' ? 0 : 1);
  return aberturas.filter(viva).sort((x, y) => r(x) - r(y) || String(y.data_referencia ?? '').localeCompare(String(x.data_referencia ?? '')));
}

/** Texto do avanço do lote: «linhas aplicadas/linhas do plano», ou «—» sem plano. */
export function avancoAbertura(a: Pick<AberturaEcra, 'linhas_total' | 'linhas_aplicadas'>): string {
  const t = num(a.linhas_total);
  return t > 0 ? `${num(a.linhas_aplicadas)}/${t}` : '—';
}
