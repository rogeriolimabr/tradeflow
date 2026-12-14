// Regras puras dos selos de conquista e da performance do campo (réplica de base44/shared/selosCampo.ts e performanceCampo.ts). Não lê nem grava nada.

export type EscopoSelo = 'PROMOTOR' | 'LOJA';
export type EstadoSelo = 'APROVADO' | 'PENDENTE' | 'RECUSADO';

export const SELOS_DEFS: ReadonlyArray<{ codigo: string; nome: string; escopo: EscopoSelo; pontos: number; criterio: string }> = [
  { codigo: 'PRESENCA', nome: 'Presença', escopo: 'PROMOTOR', pontos: 2, criterio: 'Check-in e check-out confirmados no dia.' },
  { codigo: 'DIA_COMPLETO', nome: 'Dia Completo', escopo: 'PROMOTOR', pontos: 5, criterio: 'Todas as atividades do roteiro do dia concluídas.' },
  { codigo: 'FOTO_PROVA', nome: 'Foto Prova', escopo: 'PROMOTOR', pontos: 1, criterio: 'Fotografia de execução enviada no dia.' },
  { codigo: 'TREINO_FEITO', nome: 'Treino Feito', escopo: 'PROMOTOR', pontos: 3, criterio: 'Quiz de treinamento aprovado.' },
  { codigo: 'EQUIPA', nome: 'Equipa', escopo: 'PROMOTOR', pontos: 2, criterio: 'Substituição de colega registada.' },
  { codigo: 'CONQUISTA', nome: 'Conquista', escopo: 'PROMOTOR', pontos: 4, criterio: 'Conquista reportada — exige aprovação do supervisor.' },
  { codigo: 'PESQUISA', nome: 'Pesquisa', escopo: 'PROMOTOR', pontos: 2, criterio: 'Pesquisa ao consumidor respondida (módulo ativo).' },
  { codigo: 'LOJA_PERFEITA', nome: 'Loja Perfeita', escopo: 'LOJA', pontos: 8, criterio: 'Score 100 (5 frentes), 5 linhas de stock e foto antes/depois.' },
  { codigo: 'STOCK_EM_ORDEM', nome: 'Stock em Ordem', escopo: 'LOJA', pontos: 4, criterio: 'Sem ruptura e stock acima do mínimo.' },
  { codigo: 'RUPTURA_ZERO', nome: 'Ruptura Zero', escopo: 'LOJA', pontos: 4, criterio: 'Nenhuma ruptura reportada no dia.' },
  { codigo: 'FOTO_PROVA', nome: 'Foto Prova', escopo: 'LOJA', pontos: 1, criterio: '2+ fotografias da loja no dia.' },
  { codigo: 'DIA_COMPLETO', nome: 'Dia Completo', escopo: 'LOJA', pontos: 5, criterio: 'Roteiro da loja totalmente concluído.' },
];

/** Definição do selo (código + escopo); null se não existir. */
export function defDoSelo(codigo: string, escopo: string) {
  return SELOS_DEFS.find((s) => s.codigo === codigo && s.escopo === escopo) ?? null;
}

/** A CONQUISTA nasce PENDENTE (exige a aprovação da supervisão); todos os outros nascem APROVADO. */
export const estadoInicialSelo = (codigo: string): EstadoSelo => (codigo === 'CONQUISTA' ? 'PENDENTE' : 'APROVADO');

/** Só se decide um selo pendente, e só a supervisão. */
export function erroDecidirSelo(a: { veEquipa: boolean; estado: string }): { status: number; erro: string } | null {
  if (!a.veEquipa) return { status: 403, erro: 'Só a supervisão decide uma conquista.' };
  if (a.estado !== 'PENDENTE') return { status: 409, erro: 'O selo já foi decidido.' };
  return null;
}

/** Semana ISO (AAAA-Www) de um dia AAAA-MM-DD. */
export function semanaIso(dia: string): string {
  const [y = 0, m = 1, d = 1] = dia.split('-').map(Number);
  const data = new Date(Date.UTC(y, m - 1, d));
  const n = data.getUTCDay() || 7;
  data.setUTCDate(data.getUTCDate() + 4 - n);
  const ini = new Date(Date.UTC(data.getUTCFullYear(), 0, 1));
  const semana = Math.ceil(((data.getTime() - ini.getTime()) / 86400000 + 1) / 7);
  return `${data.getUTCFullYear()}-W${String(semana).padStart(2, '0')}`;
}

export const mesDoDia = (dia: string): string => dia.slice(0, 7);

/** Pontos de um tipo de evento caem em treinamento (TREINAMENTO*, QUIZ*), mérito (MERITO*) ou operação (o resto). */
export function baldeDoEvento(tipo: string): 'treinamento' | 'merito' | 'operacao' {
  if (tipo.startsWith('TREINAMENTO') || tipo.startsWith('QUIZ')) return 'treinamento';
  if (tipo.startsWith('MERITO')) return 'merito';
  return 'operacao';
}

/** Pontos de um evento: inteiro entre −1000 e 1000 (o que sai disto é cortado, como no Base44). */
export const limitarPontosEvento = (p: number): number => Math.max(-1000, Math.min(1000, Number.isFinite(p) ? Math.trunc(p) : 0));

export type TotaisPontos = { operacao: number; treinamento: number; merito: number; total: number };

/** Totais por pessoa a partir dos eventos (a empresa já vem filtrada pelo escopo do armazenamento). Ordem: total desc, nome. */
// tipo-unknown: linhas vindas do armazenamento, lidas com conversão a cada campo
export function rankingDePontos(eventos: ReadonlyArray<{ colaborador_id?: unknown; pessoa_nome?: unknown; tipo?: unknown; pontos?: unknown }>): Array<TotaisPontos & { colaborador_id: string; nome: string }> {
  const mapa = new Map<string, TotaisPontos & { colaborador_id: string; nome: string }>();
  for (const e of eventos) {
    const id = String(e.colaborador_id ?? '');
    if (!id) continue;
    const u = mapa.get(id) ?? { colaborador_id: id, nome: String(e.pessoa_nome ?? ''), operacao: 0, treinamento: 0, merito: 0, total: 0 };
    const p = Number(e.pontos ?? 0) || 0;
    u[baldeDoEvento(String(e.tipo ?? ''))] += p;
    u.total += p;
    mapa.set(id, u);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

// tipo-unknown: linha vinda do armazenamento, lida com conversão a cada campo
type LinhaEvento = { colaborador_id?: unknown; pessoa_nome?: unknown; tipo?: unknown; pontos?: unknown; data_hora?: unknown };

/** Dia AAAA-MM-DD (hora de Luanda, UTC+1) de uma data e hora ISO; '' se não for uma data válida. */
// tipo-unknown: data vinda do armazenamento, validada ao converter
export function diaDoEvento(dataHora: unknown): string {
  const t = new Date(String(dataHora ?? '')).getTime();
  return Number.isNaN(t) ? '' : new Date(t + 3600_000).toISOString().slice(0, 10);
}

/** Ranking de um período: 'dia' (o próprio dia), 'semana' (semana ISO do dia) ou 'mes' (mês do dia). Eventos sem data válida ficam de fora. */
// tipo-unknown: linhas vindas do armazenamento, lidas com conversão a cada campo
export function rankingDoPeriodo(eventos: ReadonlyArray<LinhaEvento>, periodo: 'dia' | 'semana' | 'mes', dia: string) {
  const mesmo = (d: string): boolean => (periodo === 'dia' ? d === dia : periodo === 'semana' ? semanaIso(d) === semanaIso(dia) : mesDoDia(d) === mesDoDia(dia));
  return rankingDePontos(eventos.filter((e) => { const d = diaDoEvento(e.data_hora); return d !== '' && mesmo(d); }));
}

export type PerfilPerformance = TotaisPontos & { colaborador_id: string; nome: string; eventos: number; ultima_atividade: string | null; posicao: number | null };

/** Perfil de performance de uma pessoa (réplica de PerfilPerformanceCampo): totais por balde, nº de eventos, última atividade e posição no ranking geral. */
// tipo-unknown: linhas vindas do armazenamento, lidas com conversão a cada campo
export function perfilDePerformance(eventos: ReadonlyArray<LinhaEvento>, colaboradorId: string): PerfilPerformance {
  const ranking = rankingDePontos(eventos);
  const indice = ranking.findIndex((r) => r.colaborador_id === colaboradorId);
  const meus = eventos.filter((e) => String(e.colaborador_id ?? '') === colaboradorId);
  const datas = meus.map((e) => String(e.data_hora ?? '')).filter((d) => !Number.isNaN(new Date(d).getTime())).sort();
  const base = indice >= 0 ? ranking[indice]! : { colaborador_id: colaboradorId, nome: '', operacao: 0, treinamento: 0, merito: 0, total: 0 };
  return { ...base, eventos: meus.length, ultima_atividade: datas.length ? datas[datas.length - 1]! : null, posicao: indice >= 0 ? indice + 1 : null };
}
