import { diaDoEvento, rankingDoPeriodo } from './selos.ts';

/** Regras puras do ecrã do ranking de pontos (o servidor guarda os eventos e filtra por empresa/pessoa; isto só ordena e numera). */
export type PeriodoRanking = 'dia' | 'semana' | 'mes';
// tipo-unknown: linhas vindas do armazenamento, lidas com conversão a cada campo em selos.ts
export type EventoRanking = { colaborador_id?: unknown; pessoa_nome?: unknown; tipo?: unknown; pontos?: unknown; data_hora?: unknown };
export type LinhaRanking = { posicao: number; colaboradorId: string; nome: string; total: number; operacao: number; treinamento: number; merito: number };

export const PERIODOS_RANKING: ReadonlyArray<{ valor: PeriodoRanking; rotulo: string }> = [
  { valor: 'dia', rotulo: 'Dia' }, { valor: 'semana', rotulo: 'Semana' }, { valor: 'mes', rotulo: 'Mês' },
];
export const MAX_LINHAS_RANKING = 100;

/** Dia de hoje (AAAA-MM-DD) à hora de Luanda (UTC+1). */
export const hojeEmLuanda = (agora: Date = new Date()): string => diaDoEvento(agora.toISOString());

/** Ranking do período com posição (empates ficam em posições seguidas, como no ranking do servidor); no máximo 100 linhas; nome vazio vira «—». */
export function quadroRanking(eventos: readonly EventoRanking[], periodo: PeriodoRanking, dia: string): LinhaRanking[] {
  return rankingDoPeriodo(eventos, periodo, dia).slice(0, MAX_LINHAS_RANKING).map((r, i) => ({
    posicao: i + 1, colaboradorId: r.colaborador_id, nome: r.nome || '—', total: r.total, operacao: r.operacao, treinamento: r.treinamento, merito: r.merito,
  }));
}
