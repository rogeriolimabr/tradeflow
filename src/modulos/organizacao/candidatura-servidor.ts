// Candidatura por vídeo (T40n): liga o post da rede social à participação da campanha (réplica de campanhasCandidatarVideo).
// As travas são as de candidatura-video.ts; aqui lêem-se os registos (post, campanha, participações, ponto e visita do dia).
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { validarCandidatura, type PostParaCandidatura } from './candidatura-video.ts';

type Leitor = {
  store: { obter(recurso: string, id: string): Registro | null; todos(recurso: string): Registro[] };
  registros: { criar(usuario: Usuario, recurso: string, entrada: { [campo: string]: string | number | boolean | null }, opcoes?: { porServico?: boolean }): Registro };
};
export class ErroCandidatura extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}

type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso

/** Anexos do post (JSON em texto): só os objetos com `tipo`/`url` em texto; JSON inválido conta como sem anexos. */
export function lerAnexos(bruto: string | number | boolean | null | undefined): { tipo?: string; url?: string }[] {
  if (typeof bruto !== 'string' || bruto === '') return [];
  try {
    const j: unknown = JSON.parse(bruto); // tipo-unknown: JSON ainda não validado
    if (!Array.isArray(j)) return [];
    return j.flatMap((a: unknown) => { // tipo-unknown: elemento do JSON ainda não validado
      if (typeof a !== 'object' || a === null) return [];
      const o = a as { tipo?: unknown; url?: unknown }; // tipo-unknown: forma verificada logo abaixo
      return [{ ...(typeof o.tipo === 'string' ? { tipo: o.tipo } : {}), ...(typeof o.url === 'string' ? { url: o.url } : {}) }];
    });
  } catch { return []; }
}

/** Dia (AAAA-MM-DD) no fuso de Luanda (UTC+1, sem horário de verão). */
export const diaLuanda = (d: Date): string => new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10);

/**
 * Candidata um post de vídeo da rede social a uma campanha VIDEO_DICA_OURO e cria a participação (RECEBIDA).
 * Só a própria empresa (fora o admin), só o autor do post, post ainda no feed; ponto batido (presença que não seja falta nem anulada) e visita
 * concluída (check diário CONCLUIDO) no dia de Luanda. Os erros das regras puras mantêm o código HTTP do Base44.
 */
export function candidatarVideo(s: Leitor, usuario: Usuario, entrada: { post_id: string; campanha_id: string }, agora: Date = new Date()): Registro {
  const camp = s.store.obter('campanhas_gamificacao', entrada.campanha_id);
  if (!camp || camp.arquivado) throw new ErroCandidatura(404, 'Campanha não encontrada');
  if (!ehAdmin(usuario) && camp.cliente_id !== usuario.empresa_id) throw new ErroCandidatura(404, 'Campanha não encontrada');
  const post = s.store.obter('posts_rede_social', entrada.post_id);
  if (!post || post.arquivado || (!ehAdmin(usuario) && post.empresa_id !== usuario.empresa_id)) throw new ErroCandidatura(404, 'Post não encontrado');
  if (post.moderacao_status === 'REJEITADO') throw new ErroCandidatura(409, 'A publicação foi removida do feed.');
  const anexos = lerAnexos(campos(post).anexos);
  const paraRegras: PostParaCandidatura = { autor_id: String(post.autor_id ?? ''), anexos,
    ...(typeof post.texto === 'string' ? { texto: post.texto } : {}), ...(typeof post.link_externo === 'string' ? { link_externo: post.link_externo } : {}) };
  const hoje = diaLuanda(agora);
  const colaborador = String(usuario.colaborador_id ?? usuario.id);
  const empresa = String(camp.cliente_id);
  const daEmpresa = (recurso: string) => s.store.todos(recurso).filter((r) => r.empresa_id === empresa && !r.arquivado).map(campos);
  const ponto = daEmpresa('presencas').some((p) => p.colaborador_id === colaborador && String(p.data).slice(0, 10) === hoje && !['ANULADA', 'FALTA'].includes(String(p.status ?? '').toUpperCase()));
  const visita = daEmpresa('checks_diarios').some((c) => (c.colaborador_id === colaborador || c.criado_por === usuario.id) && String(c.data).slice(0, 10) === hoje && c.status_geral === 'CONCLUIDO');
  const r = validarCandidatura(
    { ativa: camp.ativa !== false, tipo: String(camp.tipo), cliente_id: empresa, ...(typeof camp.tag === 'string' && camp.tag !== '' ? { tag: camp.tag } : {}) },
    paraRegras,
    { usuario_id: usuario.id, ...(usuario.empresa_id ? { empresa_id: usuario.empresa_id } : {}), agora, tem_ponto_hoje: ponto, tem_visita_fechada_hoje: visita,
      participacoes: daEmpresa('participacoes_campanha').filter((p) => p.campanha_id === camp.id).map((p) => ({ colaborador_id: String(p.colaborador_id), semana: String(p.semana ?? ''), status: String(p.status), post_id: String(p.post_id ?? '') })) },
    entrada.post_id,
  );
  if (!r.ok) throw new ErroCandidatura(r.estado, r.erro);
  return s.registros.criar(usuario, 'participacoes_campanha', {
    campanha_id: camp.id, colaborador_id: usuario.id, colaborador_nome: usuario.nome ?? null, post_id: entrada.post_id, semana: r.semana,
  }, { porServico: true });
}
