import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { parChave } from './amizades.ts';

/** Quem modera o feed (admin e gestão): mesma permissão que arquiva noutros recursos. */
const modera = (pode: (acao: string, recurso: string) => boolean) => pode('arquivar', 'posts_rede_social');
const TIPOS = [['POST', 'Publicação'], ['CONQUISTA', 'Conquista'], ['INSIGHT_IA', 'Insight da IA'], ['RESUMO', 'Resumo'], ['PRODUTO_CLIENTE', 'Produto do cliente'], ['ACAO_COMERCIAL', 'Ação comercial'], ['TREINAMENTO', 'Formação'], ['VIDEO_BOAS_PRATICAS', 'Vídeo de boas práticas']] as const;
const SO_SERVIDOR = ['curtidas', 'curtidores'] as const;

/** Lista de IDs guardada em JSON (curtidores); texto inválido conta como vazio. */
export function lerIds(bruto: unknown): string[] { // tipo-unknown: valor da base ainda não validado
  if (typeof bruto !== 'string' || bruto === '') return [];
  try {
    const j: unknown = JSON.parse(bruto); // tipo-unknown: JSON ainda não validado
    return Array.isArray(j) ? j.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}

/**
 * Publicação da rede social interna (réplica de PostRedeSocial do Base44, RedeSocial.jsx). O autor, a função e a empresa vêm
 * do servidor; o post nasce APROVADO (moderação prévia desligada pelo dono em 13/11/2026); só a gestão remove do feed (REJEITADO,
 * com motivo obrigatório, carimbando quem e quando); só o autor edita o seu post; tipos automáticos (conquista, insight…) só a
 * gestão cria; curtidas só pela ação `curtir` (uma por pessoa, alterna); posts removidos só o autor e a gestão veem.
 * Visibilidade AMIGOS: vê o autor, a gestão e quem tem amizade ACEITE com o autor (par_chave).
 */
type Achar = (recurso: string, campo: string, valor: string) => Record<string, unknown> | null; // tipo-unknown: registo genérico
/** Quem vê a publicação: removida do feed só o autor e a gestão; AMIGOS também os amigos aceites do autor. */
export const postVisivel = (r: Record<string, unknown>, uid: string, gestao: boolean, achar?: Achar): boolean => { // tipo-unknown: registo genérico, só lê campos conhecidos
  if (gestao || r.autor_id === uid) return true;
  if (r.moderacao_status === 'REJEITADO') return false;
  if (r.visibilidade !== 'AMIGOS') return true;
  const autor = String(r.autor_id ?? '');
  if (!achar || !autor || !uid) return false;
  return achar('amizades_rede_social', 'par_chave', parChave(autor, uid))?.status === 'ACEITE';
};

export const postsRedeSocial = definirRecurso({
  nome: 'posts_rede_social',
  rotulo: 'Rede social',
  singular: 'Publicação',
  icone: 'documento',
  campoTitulo: 'texto',
  ordemPadrao: '-criado_em',
  descricao: 'Feed interno da empresa: publicações, conquistas e partilhas, com curtidas.',
  campos: [
    { nome: 'texto', rotulo: 'Texto', tipo: 'textoLongo', obrigatorio: true, max: 3000, lista: true },
    { nome: 'imagem_url', rotulo: 'Imagem', tipo: 'imagem' },
    { nome: 'anexos', rotulo: 'Anexos (JSON)', tipo: 'textoLongo', max: 4000 },
    { nome: 'link_externo', rotulo: 'Link externo', tipo: 'texto', max: 500 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS.map(([v, r]) => op(v, r)), padrao: 'POST', lista: true, filtro: true },
    { nome: 'visibilidade', rotulo: 'Visibilidade', tipo: 'enum', opcoes: [op('EMPRESA', 'Toda a empresa', 'verde'), op('AMIGOS', 'Amigos', 'roxo')], padrao: 'EMPRESA', filtro: true },
    { nome: 'autor_id', rotulo: 'ID do autor', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'autor_nome', rotulo: 'Autor', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'autor_role', rotulo: 'Função do autor', tipo: 'texto', somenteLeitura: true, max: 60 },
    { nome: 'curtidas', rotulo: 'Curtidas', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'curtidores', rotulo: 'Quem curtiu (JSON)', tipo: 'textoLongo', somenteLeitura: true, max: 20000 },
    { nome: 'moderacao_status', rotulo: 'Estado no feed', tipo: 'enum', opcoes: [op('APROVADO', 'No feed', 'verde'), op('REJEITADO', 'Removido do feed', 'vermelho')], padrao: 'APROVADO', lista: true, filtro: true, secao: 'Moderação' },
    { nome: 'moderacao_motivo', rotulo: 'Motivo da remoção', tipo: 'texto', max: 500, secao: 'Moderação' },
    { nome: 'moderado_por', rotulo: 'Removido por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Moderação' },
    { nome: 'moderado_em', rotulo: 'Removido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Moderação' },
  ],
  escopo: (r, { usuario, pode, achar }) => postVisivel(r, usuario.id, modera(pode), achar),
  distribuicoes: [{ titulo: 'Publicações por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode, falhar, definir }) {
      const gestao = modera(pode);
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (!atual) {
        if (!gestao && final.tipo !== 'POST') erros.tipo = 'Só a gestão cria publicações automáticas (conquista, insight, resumo…).';
        fixar('autor_id', usuario.id); fixar('autor_nome', usuario.nome ?? null); fixar('autor_role', usuario.papel ?? null);
        fixar('curtidas', 0); fixar('curtidores', null);
        for (const k of ['moderado_por', 'moderado_em', 'moderacao_motivo']) fixar(k, null);
        fixar('moderacao_status', 'APROVADO');
        return;
      }
      if ('curtidores' in definir) return; // ação `curtir` (serviço): só muda curtidores/curtidas
      // Imutáveis: autor, tipo e contagem de curtidas (esta só muda pela ação `curtir`, que passa por serviço).
      for (const k of ['autor_id', 'autor_nome', 'autor_role', 'tipo', ...SO_SERVIDOR]) fixar(k, atual[k] as string | number | null);
      const mudouFeed = final.moderacao_status !== atual.moderacao_status;
      if (!gestao && (mudouFeed || final.moderacao_motivo !== atual.moderacao_motivo)) falhar(403, 'Só a gestão remove publicações do feed.');
      if (!gestao && atual.autor_id !== usuario.id) falhar(403, 'Só o autor edita a sua publicação.');
      if (mudouFeed) {
        if (final.moderacao_status === 'REJEITADO') {
          if (vazio(final.moderacao_motivo)) { erros.moderacao_motivo = 'O motivo da remoção é obrigatório.'; return; }
          fixar('moderado_por', usuario.nome ?? usuario.id); fixar('moderado_em', new Date().toISOString());
        } else { for (const k of ['moderado_por', 'moderado_em', 'moderacao_motivo']) fixar(k, null); }
      } else {
        for (const k of ['moderado_por', 'moderado_em']) fixar(k, atual[k] as string | null);
      }
    },
  },
  acoes: [
    { chave: 'curtir', rotulo: 'Curtir', icone: 'acao', permissao: 'ler',
      visivel: (r) => r.moderacao_status !== 'REJEITADO',
      executar: ({ registro, usuario, servicos }) => {
        if (registro.moderacao_status === 'REJEITADO') throw Object.assign(new Error('A publicação foi removida do feed.'), { status: 409 });
        const ids = lerIds(registro.curtidores);
        const novos = ids.includes(usuario.id) ? ids.filter((i) => i !== usuario.id) : [...ids, usuario.id];
        return servicos.registros.atualizar(usuario, 'posts_rede_social', String(registro.id), {}, { porServico: true, definir: { curtidores: JSON.stringify(novos), curtidas: novos.length } });
      } },
  ],
});

const HORAS_STORY = 24;
/**
 * Story (réplica de StoryRedeSocial do Base44): mídia obrigatória, expira 24 h depois de criado (hora do servidor); autor do
 * servidor; só o autor ou a gestão alteram; depois de expirado deixa de aparecer a quem não é autor nem gestão; a ação
 * `visualizar` regista cada pessoa uma só vez (o autor não conta).
 */
export const storiesRedeSocial = definirRecurso({
  nome: 'stories_rede_social',
  rotulo: 'Stories',
  singular: 'Story',
  icone: 'camara',
  campoTitulo: 'legenda',
  ordemPadrao: '-criado_em',
  descricao: 'Fotos e vídeos curtos que desaparecem ao fim de 24 horas.',
  campos: [
    { nome: 'midia_url', rotulo: 'Mídia', tipo: 'texto', obrigatorio: true, max: 500 },
    { nome: 'tipo_midia', rotulo: 'Tipo de mídia', tipo: 'enum', opcoes: [op('imagem', 'Imagem'), op('video', 'Vídeo')], padrao: 'imagem' },
    { nome: 'legenda', rotulo: 'Legenda', tipo: 'texto', max: 300, lista: true },
    { nome: 'autor_id', rotulo: 'ID do autor', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'autor_nome', rotulo: 'Autor', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'visualizacoes', rotulo: 'Quem viu (JSON)', tipo: 'textoLongo', somenteLeitura: true, max: 20000 },
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  escopo: (r, { usuario, pode }) => pode('arquivar', 'stories_rede_social') || r.autor_id === usuario.id || Date.parse(String(r.expira_em)) > Date.now(),
  regras: {
    antesDeGravar({ usuario, atual, valores, final, pode, falhar, definir }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (!atual) {
        fixar('autor_id', usuario.id); fixar('autor_nome', usuario.nome ?? null); fixar('visualizacoes', null);
        fixar('expira_em', new Date(Date.now() + HORAS_STORY * 3_600_000).toISOString());
        return;
      }
      if ('visualizacoes' in definir) return; // ação `visualizar` (serviço)
      if (atual.autor_id !== usuario.id && !pode('arquivar', 'stories_rede_social')) falhar(403, 'Só o autor altera o seu story.');
      for (const k of ['autor_id', 'autor_nome', 'visualizacoes', 'expira_em']) fixar(k, atual[k] as string | null);
    },
  },
  acoes: [
    { chave: 'visualizar', rotulo: 'Marcar como visto', icone: 'acao', permissao: 'ler',
      executar: ({ registro, usuario, servicos }) => {
        if (Date.parse(String(registro.expira_em)) <= Date.now()) throw Object.assign(new Error('O story já expirou.'), { status: 409 });
        const ids = lerIds(registro.visualizacoes);
        if (registro.autor_id === usuario.id || ids.includes(usuario.id)) return { visualizacoes: ids.length };
        const novos = [...ids, usuario.id];
        servicos.registros.atualizar(usuario, 'stories_rede_social', String(registro.id), {}, { porServico: true, definir: { visualizacoes: JSON.stringify(novos) } });
        return { visualizacoes: novos.length };
      } },
  ],
});

/**
 * Comentário de uma publicação (o Base44 guarda-os dentro do post; aqui é um recurso próprio para ter autor e hora do
 * servidor): texto obrigatório, post da mesma empresa e ainda no feed; imutável; só a gestão arquiva (permissão `arquivar`); só vê os comentários quem vê a publicação.
 */
export const comentariosRedeSocial = definirRecurso({
  nome: 'comentarios_rede_social',
  rotulo: 'Comentários',
  singular: 'Comentário',
  icone: 'documento',
  campoTitulo: 'texto',
  ordemPadrao: 'criado_em',
  descricao: 'Comentários nas publicações da rede social interna.',
  campos: [
    { nome: 'post_id', rotulo: 'Publicação', tipo: 'ref', ref: 'posts_rede_social', obrigatorio: true, filtro: true },
    { nome: 'texto', rotulo: 'Comentário', tipo: 'textoLongo', obrigatorio: true, max: 1000, lista: true },
    { nome: 'autor_id', rotulo: 'ID do autor', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'autor_nome', rotulo: 'Autor', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
  ],
  /** O comentário segue o escopo do post: quem não vê a publicação não vê os comentários dela. */
  escopo: (r, { usuario, pode, obter, achar }) => {
    const p = obter('posts_rede_social', String(r.post_id ?? ''));
    return p ? postVisivel(p, usuario.id, modera(pode), achar) : modera(pode);
  },
  regras: {
    antesDeGravar({ usuario, atual, valores, final, servicos, falhar, pode }) {
      if (atual) return falhar(409, 'O comentário não se altera depois de publicado.');
      const p = servicos.store.obter('posts_rede_social', String(final.post_id));
      if (!p) return falhar(422, 'Publicação inexistente.');
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      if (String(p.empresa_id ?? '') !== empresa) return falhar(403, 'A publicação é de outra empresa.');
      if (p.moderacao_status === 'REJEITADO' || p.arquivado) return falhar(409, 'A publicação foi removida do feed.');
      if (!postVisivel(p, usuario.id, modera(pode))) return falhar(403, 'Não vê esta publicação.');
      valores.autor_id = usuario.id; final.autor_id = usuario.id;
      valores.autor_nome = usuario.nome ?? null; final.autor_nome = usuario.nome ?? null;
    },
  },
});
