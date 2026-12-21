/** Regras puras do ecrã de candidatura por vídeo (o servidor continua a decidir; isto só orienta o ecrã). */
import { postTemTag, postTemVideo } from './candidatura-video.ts';
import { lerAnexos } from './candidatura-servidor.ts';

export type PostCandidato = { id: string; texto?: string | null; link_externo?: string | null; anexos?: string | null; autor_id?: string | null; moderacao_status?: string | null; criado_em?: string | null; arquivado?: boolean };
export type ParticipacaoPost = { post_id?: string | null; status?: string | null; arquivado?: boolean };

/** Posts do próprio autor que podem concorrer: com vídeo e a tag da campanha, ainda no feed e sem candidatura ativa; mais recentes primeiro. */
export function postsParaCandidatar(posts: readonly PostCandidato[], autorId: string | null | undefined, tag: string | null | undefined, participacoes: readonly ParticipacaoPost[]): PostCandidato[] {
  if (!autorId) return [];
  const usados = new Set(participacoes.filter((p) => !p.arquivado && p.status !== 'DESCLASSIFICADA' && p.post_id).map((p) => String(p.post_id)));
  return posts
    .filter((p) => !p.arquivado && p.autor_id === autorId && p.moderacao_status !== 'REJEITADO' && !usados.has(p.id))
    .filter((p) => postTemVideo({ autor_id: autorId, anexos: lerAnexos(p.anexos), ...(p.link_externo ? { link_externo: p.link_externo } : {}) }))
    .filter((p) => postTemTag({ autor_id: autorId, ...(p.texto ? { texto: p.texto } : {}), ...(p.link_externo ? { link_externo: p.link_externo } : {}) }, tag ?? undefined))
    .sort((a, b) => String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')));
}

/** Corpo do pedido de candidatura (só ids preenchidos). */
export function corpoCandidatura(postId: string, campanhaId: string): { post_id: string; campanha_id: string } | null {
  return postId && campanhaId ? { post_id: postId, campanha_id: campanhaId } : null;
}
