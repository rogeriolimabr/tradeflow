// Dossiê executivo (réplica do cálculo de ApresentacaoPromotor.jsx do Base44): regras puras, sem acesso a dados.
// Período e dados vêm de fora; aqui só se calculam os indicadores.

export type LojaDossie = { id?: string };
export type CheckDossie = { loja_id?: string; loja?: string; geo_lat?: number | null; geo_lng?: number | null };
export type OcorrenciaDossie = {
  tipo: string; status: string; prioridade?: string; data_resolucao?: string; created_date?: string; titulo?: string; loja_nome?: string; loja?: string;
};
export type VendaDossie = { valor_total?: number | string | null };
export type ColaboradorDossie = { funcao: string; status: string };

export type DadosDossie = {
  lojas: LojaDossie[]; checks: CheckDossie[]; ocorrencias: OcorrenciaDossie[]; vendas: VendaDossie[]; colaboradores: ColaboradorDossie[];
};

export type Dossie = {
  lojasCobertas: number; totalLojas: number; indiceConformidade: number;
  rupturasSanadas: number; pctRupturasSanadas: number; vendasTotal: number; tempoMedioHoras: number;
  pctPresenca: number; topRupturas: OcorrenciaDossie[]; totalPromotores: number;
};

const PESO_PRIORIDADE: Record<string, number> = { CRITICA: 4, ALTA: 3, MEDIA: 2, BAIXA: 1 };

/** Corpo do dossiê: lojas cobertas, conformidade, rupturas sanadas, vendas, tempo médio, presença e top 5 rupturas em aberto. */
export function calcularDossie(d: DadosDossie): Dossie {
  const lojasCobertas = new Set(d.checks.map((c) => c.loja_id || c.loja)).size;
  const totalLojas = d.lojas.length;
  const indiceConformidade = totalLojas ? Math.round((lojasCobertas / totalLojas) * 100) : 0;
  const rupturas = d.ocorrencias.filter((o) => o.tipo === 'RUPTURA');
  const sanadas = rupturas.filter((o) => o.status === 'ENCERRADA');
  const pctRupturasSanadas = rupturas.length ? Math.round((sanadas.length / rupturas.length) * 100) : 0;
  const vendasTotal = d.vendas.reduce((s, v) => s + (Number(v.valor_total) || 0), 0);
  const horas = sanadas
    .filter((o) => o.data_resolucao && o.created_date)
    .map((o) => (new Date(o.data_resolucao as string).getTime() - new Date(o.created_date as string).getTime()) / 3600000);
  const tempoMedioHoras = horas.length ? Math.round((horas.reduce((s, h) => s + h, 0) / horas.length) * 10) / 10 : 0;
  const comGps = d.checks.filter((c) => c.geo_lat != null && c.geo_lng != null).length;
  const pctPresenca = d.checks.length ? Math.round((comGps / d.checks.length) * 100) : 0;
  const topRupturas = rupturas
    .filter((o) => o.status !== 'ENCERRADA')
    .sort((a, b) => (PESO_PRIORIDADE[b.prioridade ?? ''] || 0) - (PESO_PRIORIDADE[a.prioridade ?? ''] || 0))
    .slice(0, 5);
  const totalPromotores = d.colaboradores.filter((c) => c.funcao === 'PROMOTOR' && c.status === 'ATIVO').length;
  return { lojasCobertas, totalLojas, indiceConformidade, rupturasSanadas: sanadas.length, pctRupturasSanadas, vendasTotal, tempoMedioHoras, pctPresenca, topRupturas, totalPromotores };
}

/** Cor do índice de conformidade no ecrã: ≥ 80 verde, ≥ 50 âmbar, senão vermelho. */
export function tomConformidade(indice: number): 'verde' | 'ambar' | 'vermelho' {
  return indice >= 80 ? 'verde' : indice >= 50 ? 'ambar' : 'vermelho';
}

/** «Pontos a melhorar» vêm numa só string separada por «|»; vazios saem. */
export function pontosAMelhorar(texto?: string): string[] {
  return (texto ?? '').split('|').map((p) => p.trim()).filter(Boolean);
}

/** Só admin e coordenador geram a apresentação manualmente. */
export function podeGerarApresentacao(perfil: string): boolean {
  return perfil === 'admin' || perfil === 'coordenador';
}
