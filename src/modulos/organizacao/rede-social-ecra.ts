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

export type AmizadeEcra = { id: string; solicitante_id?: string | null; solicitante_nome?: string | null; destinatario_id?: string | null; destinatario_nome?: string | null; status?: string | null; arquivado?: boolean };
export type PessoaEcra = { id: string; nome?: string | null; ativo?: boolean | null; papel?: string | null };

/** Amizades de uma pessoa agrupadas: pedidos recebidos (por responder), pedidos enviados (à espera) e amigos aceites, com o nome da outra pessoa. */
export function resumoAmizades(amizades: readonly AmizadeEcra[], euId: string): { recebidos: AmizadeEcra[]; enviados: AmizadeEcra[]; amigos: { id: string; pessoaId: string; nome: string }[] } {
  const minhas = amizades.filter((a) => !a.arquivado && (a.solicitante_id === euId || a.destinatario_id === euId));
  const outra = (a: AmizadeEcra) => (a.solicitante_id === euId ? { id: a.destinatario_id ?? '', nome: a.destinatario_nome } : { id: a.solicitante_id ?? '', nome: a.solicitante_nome });
  return {
    recebidos: minhas.filter((a) => a.status === 'PENDENTE' && a.destinatario_id === euId),
    enviados: minhas.filter((a) => a.status === 'PENDENTE' && a.solicitante_id === euId),
    amigos: minhas.filter((a) => a.status === 'ACEITE').map((a) => ({ id: a.id, pessoaId: outra(a).id, nome: outra(a).nome ?? '—' })).sort((x, y) => x.nome.localeCompare(y.nome, 'pt')),
  };
}

const semAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Pessoas a quem se pode pedir amizade: ativas, não eu, sem pedido pendente, amizade aceite nem bloqueio com o par
 * (recusadas e canceladas podem voltar a ser pedidas). `termo` filtra pelo nome sem distinguir acentos nem maiúsculas.
 */
export function pessoasSugeridas(pessoas: readonly PessoaEcra[], amizades: readonly AmizadeEcra[], euId: string, termo = '', limite = 10): PessoaEcra[] {
  const ocupadas = new Set<string>();
  for (const a of amizades) {
    if (a.arquivado || !['PENDENTE', 'ACEITE', 'BLOQUEADA'].includes(String(a.status))) continue;
    if (a.solicitante_id === euId && a.destinatario_id) ocupadas.add(a.destinatario_id);
    if (a.destinatario_id === euId && a.solicitante_id) ocupadas.add(a.solicitante_id);
  }
  const t = semAcentos(termo.trim());
  return pessoas
    .filter((p) => p.id !== euId && p.ativo !== false && p.papel !== 'cliente' && !ocupadas.has(p.id) && (!t || semAcentos(p.nome ?? '').includes(t)))
    .sort((a, b) => String(a.nome ?? '').localeCompare(String(b.nome ?? ''), 'pt'))
    .slice(0, Math.max(0, limite));
}
