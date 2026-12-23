/** Regras puras do ecrã dos retornos de mercadoria (réplica de RetornoMercadoria no Entregas.jsx): o servidor valida; isto organiza o que veio e prepara o que se grava antes de cada ação. */
export type RetornoLinha = {
  id: string;
  entrega_id?: string | null;
  status?: string;
  quantidade?: number | string | null;
  quantidade_recebida?: number | string | null;
  quantidade_retida_un?: number | string | null;
  quantidade_conforme_inspecionada?: number | string | null;
  quantidade_liberada_un?: number | string | null;
  arquivado?: boolean;
};

export type ChaveAcaoRetorno = 'receber' | 'inspecionar' | 'libertar';
export type AcaoRetorno = { chave: ChaveAcaoRetorno; rotulo: string };
export type GrupoRetornos = { chave: 'por_receber' | 'retidos' | 'tratados'; rotulo: string; retornos: RetornoLinha[] };
export type EntradaAcaoRetorno = { ok: true; campos: Record<string, number | string> } | { ok: false; erro: string };

export const CONDICOES_RECECAO = ['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA'] as const;
export const CONDICOES_INSPECAO_ECRA = ['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA', 'MISTA'] as const;

const num = (v: number | string | null | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const vivo = (r: RetornoLinha) => !r.arquivado && r.status !== 'ANULADA';
const porReceber = (r: RetornoLinha) => r.status === 'PENDENTE' || r.status === 'RECEBIDA_PARCIAL';
const comRetido = (r: RetornoLinha) => num(r.quantidade_retida_un) > 0;

/** Falta receber: a quantidade a devolver menos a já recebida (nunca negativa). */
export const faltaReceber = (r: Pick<RetornoLinha, 'quantidade' | 'quantidade_recebida'>): number => Math.max(0, num(r.quantidade) - num(r.quantidade_recebida));

/** Unidades conformes já inspecionadas que ainda esperam a libertação. */
export const porLibertar = (r: Pick<RetornoLinha, 'quantidade_conforme_inspecionada' | 'quantidade_liberada_un'>): number => Math.max(0, num(r.quantidade_conforme_inspecionada) - num(r.quantidade_liberada_un));

/**
 * Grupos: por receber (pendente ou em parte), com retido (à espera de inspeção/libertação) e tratados (o resto, recentes primeiro).
 * Um retorno recebido em parte com retido aparece só em «por receber». Anulados e arquivados não aparecem; grupos vazios saem.
 */
export function agruparRetornos(retornos: readonly RetornoLinha[]): GrupoRetornos[] {
  const vivos = retornos.filter(vivo);
  const g: GrupoRetornos[] = [
    { chave: 'por_receber', rotulo: 'Por receber', retornos: vivos.filter(porReceber) },
    { chave: 'retidos', rotulo: 'Mercadoria retida', retornos: vivos.filter((r) => !porReceber(r) && comRetido(r)) },
    { chave: 'tratados', rotulo: 'Tratados', retornos: vivos.filter((r) => !porReceber(r) && !comRetido(r)).reverse() },
  ];
  return g.filter((x) => x.retornos.length > 0);
}

/** Ações do ecrã pelo estado (as do recurso `kubuka_retornos`): receber enquanto falta; inspecionar com retido; libertar o conforme inspecionado. */
export function acoesRetorno(r: RetornoLinha): AcaoRetorno[] {
  if (!vivo(r)) return [];
  const a: AcaoRetorno[] = [];
  if (porReceber(r)) a.push({ chave: 'receber', rotulo: 'Receber' });
  if (comRetido(r)) a.push({ chave: 'inspecionar', rotulo: 'Inspecionar' });
  if (comRetido(r) && porLibertar(r) > 0) a.push({ chave: 'libertar', rotulo: 'Libertar' });
  return a;
}

const inteiroPositivo = (t: string, max: number): number | null => {
  const n = Number(t.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= max ? n : null;
};

/**
 * Campos a gravar no retorno antes da ação (o servidor volta a validar): receber → quantidade e condição à chegada (até ao que falta);
 * inspecionar → condição e quantidade conforme (0 até ao retido); libertar → quantidade (até ao conforme inspecionado por libertar).
 */
export function entradaAcaoRetorno(r: RetornoLinha, chave: ChaveAcaoRetorno, quantidade: string, condicao: string): EntradaAcaoRetorno {
  if (chave === 'receber') {
    const q = inteiroPositivo(quantidade, faltaReceber(r));
    if (q === null) return { ok: false, erro: `Quantidade entre 0 e ${faltaReceber(r)}.` };
    if (!(CONDICOES_RECECAO as readonly string[]).includes(condicao)) return { ok: false, erro: 'Escolha a condição à chegada.' };
    return { ok: true, campos: { rececao_quantidade: q, rececao_condicao: condicao } };
  }
  if (chave === 'inspecionar') {
    const retida = num(r.quantidade_retida_un);
    const conforme = quantidade.trim() === '' ? NaN : Number(quantidade.trim().replace(',', '.'));
    if (!(CONDICOES_INSPECAO_ECRA as readonly string[]).includes(condicao)) return { ok: false, erro: 'Escolha a condição na inspeção.' };
    if (!Number.isFinite(conforme) || conforme < 0 || conforme > retida) return { ok: false, erro: `Quantidade conforme entre 0 e ${retida}.` };
    return { ok: true, campos: { inspecao_condicao: condicao, inspecao_conforme: conforme } };
  }
  const q = inteiroPositivo(quantidade, porLibertar(r));
  if (q === null) return { ok: false, erro: `Quantidade entre 0 e ${porLibertar(r)}.` };
  return { ok: true, campos: { liberacao_quantidade: q } };
}
