// Candidatura por vídeo (T40n): liga o post da rede social à participação da campanha, com as travas de candidatura-video.ts.
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { ehAdmin } from '../../nucleo/permissoes.ts';
import { semanaISO, validarCandidatura, type PostParaCandidatura } from './candidatura-video.ts';

type Leitor = {
  store: { obter(recurso: string, id: string): Registro | null; todos(recurso: string): Registro[] };
  registros: { criar(usuario: Usuario, recurso: string, entrada: Record<string, string>, opcoes: { porServico: true }): { id?: unknown } };
};
export class ErroCandidatura extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}
type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso
const LUANDA_MS = 3600000; // Luanda é UTC+1 o ano todo

/** Anexos do post guardados em JSON; texto inválido conta como sem anexos. */
export function lerAnexos(bruto: string | number | boolean | null | undefined): { tipo?: string }[] {
  if (typeof bruto !== 'string' || bruto === '') return [];
  try {
    const j: unknown = JSON.parse(bruto); // tipo-unknown: JSON ainda não validado
    if (!Array.isArray(j)) return [];
    return j.filter((x): x is { tipo?: string } => typeof x === 'object' && x !== null).map((x) => ({ tipo: typeof x.tipo === 'string' ? x.tipo : undefined }));
  } catch { return []; }
}

/** Candidata o post de vídeo da própria pessoa a uma campanha VIDEO_DICA_OURO; cria a participação RECEBIDA e devolve o id. */
export function candidatarVideo(s: Leitor, usuario: Usuario, entrada: { campanha_id?: string; post_id?: string }, agora: Date = new Date()): { participacao_id: string; semana: string } {
  const camp = s.store.obter('campanhas_gamificacao', entrada.campanha_id ?? '');
  if (!camp || camp.arquivado) throw new ErroCandidatura(404, 'Campanha inexistente.');
  const post = s.store.obter('posts_rede_social', entrada.post_id ?? '');
  if (!post || post.arquivado || post.moderacao_status === 'REJEITADO') throw new ErroCandidatura(404, 'Publicação inexistente.');
  if (!ehAdmin(usuario) && camp.cliente_id !== usuario.empresa_id) throw new ErroCandidatura(404, 'Campanha inexistente.');
  const colaborador = String(usuario.colaborador_id ?? usuario.id);
  const hoje = new Date(agora.getTime() + LUANDA_MS).toISOString().slice(0, 10);
  const meus = (recurso: string) => s.store.todos(recurso).filter((r) => !r.arquivado && r.empresa_id === camp.cliente_id).map(campos);
  const p = campos(post);
  const paraValidar: PostParaCandidatura = { autor_id: String(p.autor_id ?? ''), texto: String(p.texto ?? ''), link_externo: String(p.link_externo ?? ''), anexos: lerAnexos(p.anexos) };
  const c = campos(camp);
  const r = validarCandidatura(
    { ativa: c.ativa !== false, tipo: String(c.tipo), cliente_id: String(c.cliente_id), tag: String(c.tag ?? '') },
    paraValidar,
    {
      usuario_id: usuario.id, empresa_id: usuario.empresa_id ?? undefined, agora,
      participacoes: s.store.todos('participacoes_campanha').filter((x) => !x.arquivado && x.campanha_id === camp.id)
        .map((x) => ({ colaborador_id: String(x.colaborador_id), semana: String(x.semana ?? ''), status: String(x.status), post_id: x.post_id ? String(x.post_id) : undefined })),
      tem_ponto_hoje: meus('presencas').some((x) => x.colaborador_id === colaborador && String(x.data).slice(0, 10) === hoje && String(x.status ?? '').toUpperCase() !== 'ANULADA'),
      tem_visita_fechada_hoje: meus('visitas').some((x) => x.colaborador_id === colaborador && String(x.data).slice(0, 10) === hoje && x.status === 'CONCLUIDA'),
    },
    String(post.id),
  );
  if (!r.ok) throw new ErroCandidatura(r.estado, r.erro);
  const criada = s.registros.criar(usuario, 'participacoes_campanha', {
    campanha_id: String(camp.id), colaborador_id: usuario.id, colaborador_nome: usuario.nome ?? '', post_id: String(post.id), semana: semanaISO(agora),
  }, { porServico: true });
  return { participacao_id: String(criada.id), semana: r.semana };
}
