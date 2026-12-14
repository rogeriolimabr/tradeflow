/** Regras puras do ecrã de votação das campanhas de vídeo (o servidor continua a decidir; isto só orienta o ecrã). */
export type ParticipacaoEcra = { id: string; colaborador_nome?: string | null; status: string; votos: number };

/** Candidaturas visíveis na votação: sem as desclassificadas, mais votadas primeiro (empate: nome). */
export function candidatosParaVotar(partes: ParticipacaoEcra[]): ParticipacaoEcra[] {
  return partes
    .filter((p) => p.status !== 'DESCLASSIFICADA')
    .sort((a, b) => b.votos - a.votos || String(a.colaborador_nome ?? '').localeCompare(String(b.colaborador_nome ?? ''), 'pt'));
}

/** Um voto por pessoa e campanha: depois de votar, o botão fecha em toda a campanha. */
export function podeVotarNoEcra(campanhaAtiva: boolean, jaVotou: boolean): boolean {
  return campanhaAtiva && !jaVotou;
}
