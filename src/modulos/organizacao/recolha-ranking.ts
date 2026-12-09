// Recolha do ranking MAIS_ATIVO (T40i): converte os registos do servidor (checks, vendas, presenças, ocorrências)
// do período da campanha na entrada de `atividadePorColaborador`. Função pura: quem liga lê os registos e passa-os aqui.
import type { EntradaRanking } from './ranking-mais-ativo.ts';

type Registo = { [campo: string]: string | number | boolean | null | undefined };

export type CampanhaRecolha = { data_inicio: string; data_fim: string };
export type DadosRecolha = {
  campanha: CampanhaRecolha;
  /** Colaboradores da empresa do cliente da campanha (só os ATIVOS contam). */
  colaboradores: readonly { id: string; status?: string | null }[];
  checks?: readonly Registo[];
  vendas?: readonly Registo[];
  presencas?: readonly Registo[];
  ocorrencias?: readonly Registo[];
};

const CAMPOS_FOTO = ['foto_prova', 'foto_fachada', 'foto_antes', 'foto_depois', 'foto_ponto_extra', 'foto_concorrente'] as const;
const texto = (v: string | number | boolean | null | undefined) => (v == null ? '' : String(v));

/** Data (AAAA-MM-DD) dentro do período, inclusive nos dois extremos. */
export function dentroDoPeriodo(data: string | number | boolean | null | undefined, c: CampanhaRecolha): boolean {
  const d = texto(data).slice(0, 10);
  // nosemgrep: regex_dos — regex fixa de tamanho constante (AAAA-MM-DD)
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= c.data_inicio && d <= c.data_fim;
}

/**
 * Regras: só colaboradores ATIVOS são elegíveis; só registos não arquivados e dentro do período;
 * venda cancelada/anulada não conta e vale o valor líquido; presença anulada (status ANULADA) não conta;
 * o ponto extra e os posts/erros ainda não têm recurso no TradeFlow e entram vazios.
 */
export function montarEntradaRanking(d: DadosRecolha): EntradaRanking {
  const { campanha: c } = d;
  const vivo = (r: Registo) => !r.arquivado;
  return {
    elegiveis: d.colaboradores.filter((x) => texto(x.status).toUpperCase() === 'ATIVO').map((x) => x.id),
    checks: (d.checks ?? []).filter((r) => vivo(r) && dentroDoPeriodo(r.data, c)).map((r) => ({
      data: texto(r.data).slice(0, 10),
      status_geral: texto(r.status_geral) || null,
      hora_chegada: texto(r.hora_chegada) || null,
      autores: [texto(r.colaborador_id) || null],
      fotos: CAMPOS_FOTO.map((k) => texto(r[k]) || null),
    })),
    vendas: (d.vendas ?? []).filter((r) => vivo(r) && dentroDoPeriodo(r.data, c) && !['CANCELADA', 'ANULADA'].includes(texto(r.status).toUpperCase()))
      .map((r) => ({ user_id: texto(r.vendedor_id) || null, valor_total: Number(r.valor_liquido ?? 0) })),
    presencas: (d.presencas ?? []).filter((r) => vivo(r) && dentroDoPeriodo(r.data, c) && texto(r.status).toUpperCase() !== 'ANULADA')
      .map((r) => ({ user_id: texto(r.colaborador_id) || null, data: texto(r.data).slice(0, 10) })),
    ocorrencias: (d.ocorrencias ?? []).filter((r) => vivo(r) && dentroDoPeriodo(r.data_ocorrencia, c))
      .map((r) => ({ user_id: texto(r.colaborador_id) || null, foto_url: texto(r.foto) || null })),
  };
}
