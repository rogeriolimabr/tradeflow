/** Regras puras do ecrã da Rede social (só lê e agrupa; o servidor decide quem vê cada publicação, e o feed já vem filtrado). */
import { lerIds } from './recursos/rede-social.ts';

export type PostEcra = { id: string; texto?: string | null; tipo?: string | null; autor_nome?: string | null; curtidas?: number | null; moderacao_status?: string | null; criado_em?: string | null; arquivado?: boolean };
export type ComentarioEcra = { id: string; post_id?: string | null; arquivado?: boolean };
export type StoryEcra = { id: string; legenda?: string | null; autor_nome?: string | null; visualizacoes?: string | null; expira_em?: string | null; arquivado?: boolean };

/** Publicações no feed: fora as removidas (REJEITADO) e as arquivadas, da mais recente para a mais antiga. */
export function feedVisivel(posts: readonly PostEcra[]): PostEcra[] {
  return posts
    .filter((p) => !p.arquivado && p.moderacao_status !== 'REJEITADO')
    .sort((a, b) => String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')));
}

/** Nº de comentários por publicação (ignora arquivados e comentários sem publicação). */
export function comentariosPorPost(comentarios: readonly ComentarioEcra[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of comentarios) if (!c.arquivado && c.post_id) m.set(c.post_id, (m.get(c.post_id) ?? 0) + 1);
  return m;
}

/** Stories ainda válidos (expiram às 24 h): sem data de expiração conta como expirado; mais recentes a expirar por último. */
export function storiesAtivos(stories: readonly StoryEcra[], agora: Date): (StoryEcra & { vistas: number })[] {
  const t = agora.getTime();
  return stories
    .filter((s) => !s.arquivado && s.expira_em && new Date(s.expira_em).getTime() > t)
    .sort((a, b) => String(a.expira_em).localeCompare(String(b.expira_em)))
    .map((s) => ({ ...s, vistas: lerIds(s.visualizacoes).length }));
}
