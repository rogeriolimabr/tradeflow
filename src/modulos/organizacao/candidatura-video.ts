// Candidatura automática por vídeo/tag (réplica de base44/functions/campanhasCandidatarVideo): regras puras.
// A ligação à rede social (posts) e a criação da participação ficam para quando o módulo de posts existir.

/** Semana ISO ("2026-W50") da data, em UTC; segunda-feira é o primeiro dia. */
export function semanaISO(d: Date): string {
  const data = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  data.setUTCDate(data.getUTCDate() - ((data.getUTCDay() + 6) % 7) + 3);
  const primeiraQuinta = new Date(Date.UTC(data.getUTCFullYear(), 0, 4));
  const semana = 1 + Math.round(((data.getTime() - primeiraQuinta.getTime()) / 86400000 - 3 + ((primeiraQuinta.getUTCDay() + 6) % 7)) / 7);
  return `${data.getUTCFullYear()}-W${String(semana).padStart(2, '0')}`;
}

export type CampanhaParaCandidatura = { ativa: boolean; tipo: string; cliente_id: string; tag?: string };
export type PostParaCandidatura = { autor_id: string; texto?: string; link_externo?: string; anexos?: { tipo?: string }[] };
export type ContextoCandidatura = {
  usuario_id: string; empresa_id?: string; agora: Date;
  participacoes: { colaborador_id: string; semana: string; status: string; post_id?: string }[];
  tem_ponto_hoje: boolean; tem_visita_fechada_hoje: boolean;
};
export type ResultadoCandidatura = { ok: true; semana: string } | { ok: false; erro: string; estado: 400 | 403 | 409 };

/** O post é vídeo: anexo de vídeo ou ligação youtu/vimeo/.mp4. */
export function postTemVideo(post: PostParaCandidatura): boolean {
  return (post.anexos ?? []).some((a) => String(a.tipo ?? '').includes('video')) || /youtu|vimeo|\.mp4/i.test(post.link_externo ?? '');
}

/** O texto ou a ligação do post contém a tag da campanha (sem cardinal, sem distinguir maiúsculas). Sem tag, passa. */
export function postTemTag(post: PostParaCandidatura, tag?: string): boolean {
  if (!tag) return true;
  const t = tag.toLowerCase().replace(/^#/, '');
  return `${post.texto ?? ''} ${post.link_externo ?? ''}`.toLowerCase().includes(t);
}

/** Todas as travas da candidatura, pela ordem do Base44. */
export function validarCandidatura(campanha: CampanhaParaCandidatura, post: PostParaCandidatura, ctx: ContextoCandidatura, post_id: string): ResultadoCandidatura {
  if (!campanha.ativa) return { ok: false, erro: 'Campanha inativa', estado: 400 };
  if (campanha.tipo !== 'VIDEO_DICA_OURO') return { ok: false, erro: 'Candidatura só em campanhas de vídeo', estado: 400 };
  if (ctx.empresa_id && campanha.cliente_id && ctx.empresa_id !== campanha.cliente_id) return { ok: false, erro: 'Só podes candidatar-te a campanhas da tua empresa', estado: 403 };
  if (post.autor_id !== ctx.usuario_id) return { ok: false, erro: 'Só podes candidatar o teu próprio post', estado: 403 };
  if (!postTemVideo(post)) return { ok: false, erro: 'O post tem de ser um vídeo', estado: 400 };
  if (!postTemTag(post, campanha.tag)) return { ok: false, erro: `O vídeo tem de incluir a tag ${campanha.tag}`, estado: 400 };
  const semana = semanaISO(ctx.agora);
  if (ctx.participacoes.some((p) => p.colaborador_id === ctx.usuario_id && p.semana === semana && p.status !== 'DESCLASSIFICADA')) return { ok: false, erro: 'Já candidataste um vídeo esta semana', estado: 409 };
  if (ctx.participacoes.some((p) => p.post_id === post_id)) return { ok: false, erro: 'Este vídeo já está candidatado', estado: 409 };
  if (!ctx.tem_ponto_hoje) return { ok: false, erro: 'Precisas de ter ponto batido hoje', estado: 403 };
  if (!ctx.tem_visita_fechada_hoje) return { ok: false, erro: 'Precisas de ter a visita fechada hoje', estado: 403 };
  return { ok: true, semana };
}
