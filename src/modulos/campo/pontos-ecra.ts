/** Regras puras do ecrã de Pontos de ação do campo (o servidor valida e decide o que se vê; isto só ordena e resume). */

export type PontoEcra = { id: string; nome: string; codigo?: string | null; cidade?: string | null; status: string; gps_confirmado?: boolean | null; latitude?: number | null; longitude?: number | null };
export type LigacaoPontoEcra = { id: string; ponto_id: string; ponto_nome?: string | null; acao_id?: string | null; status: string; promotora_nome?: string | null; horario_inicio?: string | null; horario_fim?: string | null };

/** Ativos primeiro; dentro do grupo, por cidade e nome. */
export function ordenarPontos<T extends PontoEcra>(pontos: readonly T[]): T[] {
  return [...pontos].sort((a, b) => Number(a.status !== 'ATIVO') - Number(b.status !== 'ATIVO') || (a.cidade ?? '').localeCompare(b.cidade ?? '', 'pt') || a.nome.localeCompare(b.nome, 'pt'));
}

/** Ativos, inativos e ativos sem GPS confirmado (precisam de confirmação no terreno). */
export function resumoDePontos(pontos: readonly PontoEcra[]): { ativos: number; inativos: number; semGps: number } {
  const ativos = pontos.filter((p) => p.status === 'ATIVO');
  return { ativos: ativos.length, inativos: pontos.length - ativos.length, semGps: ativos.filter((p) => !p.gps_confirmado).length };
}

/** Em curso (ATIVO) primeiro, depois planeados; concluídos e cancelados no fim. */
export function ordenarLigacoes<T extends LigacaoPontoEcra>(ligacoes: readonly T[]): T[] {
  const peso = (l: LigacaoPontoEcra) => (l.status === 'ATIVO' ? 0 : l.status === 'PLANEADO' ? 1 : 2);
  return [...ligacoes].sort((a, b) => peso(a) - peso(b) || (a.ponto_nome ?? '').localeCompare(b.ponto_nome ?? '', 'pt'));
}

export function horarioDaLigacao(l: Pick<LigacaoPontoEcra, 'horario_inicio' | 'horario_fim'>): string {
  return l.horario_inicio && l.horario_fim ? `${l.horario_inicio}–${l.horario_fim}` : '—';
}
