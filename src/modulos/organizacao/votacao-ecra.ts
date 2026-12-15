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

/** #289: quem vê todos os votos (gestão) só conta como «já votou» os votos com o seu próprio votante_id. */
export function jaVotouNoEcra(votos: { votante_id?: string | null }[], usuarioId: string | null | undefined): boolean {
  if (!usuarioId) return false;
  return votos.some((v) => v.votante_id === usuarioId);
}
