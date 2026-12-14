import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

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
 * Visibilidade AMIGOS: sem entidade de amizade, vê só o autor e a gestão (conservador).
 */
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
  escopo: (r, { usuario, pode }) => {
    const gestao = modera(pode);
    const meu = r.autor_id === usuario.id;
    if (r.moderacao_status === 'REJEITADO' || r.visibilidade === 'AMIGOS') return gestao || meu;
    return true;
  },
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
