/** Regras puras do ecrã das respostas da pesquisa semanal (o servidor corrige, calcula o aproveitamento e os pontos; isto só ordena e resume). */

export type RespostaSemanalEcra = { id: string; semana?: string | null; colaborador_nome?: string | null; funcao_alvo?: string | null; aproveitamento?: number | null; pontos_ganhos?: number | null; data?: string | null };

// tipo-unknown: valor vindo da lista do servidor, validado por Number.isFinite
const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Semana mais recente primeiro, depois o menor aproveitamento (quem precisa de apoio), depois o nome. */
export function ordenarRespostasSemanais<T extends RespostaSemanalEcra>(respostas: readonly T[]): T[] {
  return [...respostas].sort((a, b) => (b.semana ?? '').localeCompare(a.semana ?? '') || num(a.aproveitamento) - num(b.aproveitamento) || (a.colaborador_nome ?? '').localeCompare(b.colaborador_nome ?? '', 'pt'));
}

/** Total, aproveitamento médio (inteiro) e pontos somados; sem respostas, tudo a zero. */
export function resumoDeRespostasSemanais(respostas: readonly RespostaSemanalEcra[]): { total: number; mediaAproveitamento: number; pontos: number } {
  if (!respostas.length) return { total: 0, mediaAproveitamento: 0, pontos: 0 };
  return { total: respostas.length, mediaAproveitamento: Math.round(respostas.reduce((t, r) => t + num(r.aproveitamento), 0) / respostas.length), pontos: respostas.reduce((t, r) => t + num(r.pontos_ganhos), 0) };
}
