/** Regras puras do ecrã de gestão dos finalistas (o servidor valida as transições; isto só prepara os pedidos). */
export type ParticipacaoGestao = { id: string; colaborador_nome?: string | null; status: string; votos: number; premio_entregue?: boolean | null; arquivado?: boolean };
export type Alteracao = { id: string; status: 'FINALISTA' | 'RECEBIDA' };

/** Alterações de estado para definir finalistas (as 3 mais votadas): só o que muda; o vencedor nunca é rebaixado. */
export function alteracoesFinalistas(tipo: string, partes: readonly ParticipacaoGestao[]): { erro?: string; alteracoes: Alteracao[] } {
  const vivas = partes.filter((p) => !p.arquivado);
  // Mesma regra de planearFinalistas (recursos/campanhas.ts, testada contra esta em tests/finalistas-ecra.test.ts); não se importa
  // aqui para o ecrã não arrastar o recurso do servidor.
  if (tipo !== 'VIDEO_DICA_OURO') return { erro: 'Finalistas só em campanhas de vídeo', alteracoes: [] };
  const ativas = vivas.filter((p) => p.status !== 'DESCLASSIFICADA').sort((a, b) => b.votos - a.votos);
  const plano = { finalistas: ativas.slice(0, 3).map((p) => p.id), recebidas: ativas.slice(3).map((p) => p.id) };
  const estado = new Map(vivas.map((p) => [p.id, p.status]));
  const alteracoes: Alteracao[] = [
    ...plano.finalistas.filter((id) => estado.get(id) === 'RECEBIDA').map((id) => ({ id, status: 'FINALISTA' as const })),
    ...plano.recebidas.filter((id) => estado.get(id) === 'FINALISTA').map((id) => ({ id, status: 'RECEBIDA' as const })),
  ];
  return { alteracoes };
}

/** Ações possíveis por estado, como as transições do servidor (desclassificar exige motivo). */
export function acoesParticipacao(status: string, premioEntregue: boolean): ('finalista' | 'recebida' | 'vencedor' | 'desclassificar' | 'premio')[] {
  if (status === 'RECEBIDA') return ['finalista', 'desclassificar'];
  if (status === 'FINALISTA') return ['vencedor', 'recebida', 'desclassificar'];
  if (status === 'VENCEDOR') return premioEntregue ? ['desclassificar'] : ['premio', 'desclassificar'];
  return [];
}

/** Motivo da desclassificação: obrigatório (≥ 5 letras depois de aparado). */
export function motivoDesclassificacao(texto: string): { ok: true; motivo: string } | { ok: false; erro: string } {
  const motivo = texto.trim();
  return motivo.length >= 5 ? { ok: true, motivo } : { ok: false, erro: 'Indique o motivo da desclassificação (pelo menos 5 letras).' };
}

/** Participações para a gestão: ativas primeiro por votos, desclassificadas no fim. */
export function participacoesGestao(partes: readonly ParticipacaoGestao[]): ParticipacaoGestao[] {
  const peso = (p: ParticipacaoGestao) => (p.status === 'DESCLASSIFICADA' ? 1 : 0);
  return partes.filter((p) => !p.arquivado).sort((a, b) => peso(a) - peso(b) || b.votos - a.votos || String(a.colaborador_nome ?? '').localeCompare(String(b.colaborador_nome ?? ''), 'pt'));
}
