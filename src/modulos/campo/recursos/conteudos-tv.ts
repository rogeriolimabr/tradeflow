import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { errosConteudoTv, lerVantagensTv, mesmoNomeCanal, ORIGENS_TERRENO_TV } from '../tv.ts';

/**
 * Conteúdo da TV TradeFlow (réplica de ConteudoTVCowbell). Quem não vê a equipa (promotora) só envia: o conteúdo nasce
 * pendente de aprovação e inativo, com origem GRAVACAO/GALERIA, sem destaque; só a supervisão/gestão edita e aprova
 * (aprovar = pendente deixa de ser verdadeiro e o conteúdo passa a ativo). Pendente ⇒ nunca ativo. Autor e nome do servidor.
 * O canal tem de existir (só a categoria Institucional pode ficar sem canal).
 */
export const conteudosTv = definirRecurso({
  nome: 'conteudos_tv',
  rotulo: 'Conteúdos da TV',
  singular: 'Conteúdo da TV',
  icone: 'video',
  campoTitulo: 'titulo',
  ordemPadrao: 'ordem',
  descricao: 'Vídeos, avisos, documentos e fotos que passam na TV TradeFlow.',
  campos: [
    { nome: 'canal', rotulo: 'Canal', tipo: 'texto', max: 120, lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'enum', obrigatorio: true, padrao: 'EPISODIO', lista: true, filtro: true, opcoes: [
      op('ABERTURA', 'Abertura', 'roxo'), op('INSTITUCIONAL', 'Institucional', 'cinza'), op('COMMERCIAL', 'Comercial', 'azul'), op('EPISODIO', 'Episódio', 'azul'),
      op('TREINAMENTO', 'Treinamento', 'verde'), op('INFORMACAO', 'Informação', 'roxo'), op('DOCUMENTO', 'Documento', 'cinza'), op('FOTO_ACAO', 'Foto de ação', 'vermelho'), op('MOTIVACAO', 'Motivação', 'amarelo'),
    ] },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Texto', tipo: 'textoLongo', max: 2000 },
    { nome: 'url_video', rotulo: 'Vídeo', tipo: 'texto', max: 600 },
    { nome: 'url_poster', rotulo: 'Capa', tipo: 'texto', max: 600 },
    { nome: 'url_audio', rotulo: 'Áudio', tipo: 'texto', max: 600 },
    { nome: 'url_documento', rotulo: 'Documento', tipo: 'texto', max: 600 },
    { nome: 'link_externo', rotulo: 'Ligação externa', tipo: 'texto', max: 600 },
    { nome: 'duracao', rotulo: 'Duração (segundos)', tipo: 'inteiro', min: 0, max: 86400, padrao: 0 },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 120 },
    { nome: 'produto_formula', rotulo: 'Fórmula do produto', tipo: 'texto', max: 400 },
    { nome: 'produto_vantagens_json', rotulo: 'Vantagens do produto', tipo: 'textoLongo', padrao: '[]', ajuda: 'Lista JSON de textos.' },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'destaque', rotulo: 'Destaque', tipo: 'booleano', padrao: false, lista: true },
    { nome: 'pendente_aprovacao', rotulo: 'A aguardar aprovação', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'origem_video', rotulo: 'Origem do vídeo', tipo: 'enum', padrao: 'ADMIN', opcoes: [op('GRAVACAO', 'Gravado na app', 'azul'), op('GALERIA', 'Da galeria', 'roxo'), op('ADMIN', 'Da gestão', 'cinza')] },
    { nome: 'criado_por_id', rotulo: 'Enviado por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'criado_por_nome', rotulo: 'Enviado por', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, pode }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const supervisao = veEquipa(pode);
      if (!supervisao) {
        if (atual) { erros.categoria = 'Só a supervisão altera um conteúdo.'; return; }
        if (!(ORIGENS_TERRENO_TV as readonly string[]).includes(String(final.origem_video))) { erros.origem_video = 'Indique se o vídeo foi gravado na app ou veio da galeria.'; return; }
        fixar('pendente_aprovacao', true); fixar('ativo', false); fixar('destaque', false);
      }
      const vantagens = lerVantagensTv(vazio(final.produto_vantagens_json) ? '[]' : final.produto_vantagens_json);
      Object.assign(erros, errosConteudoTv({
        categoria: String(final.categoria ?? ''), canal: String(final.canal ?? ''), duracao: Number(final.duracao ?? 0), origem: String(final.origem_video ?? ''), vantagens,
        enderecos: { url_video: String(final.url_video ?? ''), url_poster: String(final.url_poster ?? ''), url_audio: String(final.url_audio ?? ''), url_documento: String(final.url_documento ?? ''), link_externo: String(final.link_externo ?? '') },
      }));
      if (!vazio(final.acao_id)) {
        try { const a = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); fixar('acao_nome', String(a.nome ?? '')); } catch { erros.acao_id = 'Ação inexistente.'; }
      } else fixar('acao_nome', null);
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      const canal = String(final.canal ?? '').trim();
      if (!erros.canal && canal && !servicos.store.todos('canais_tv').some((r) => !r.arquivado && r.empresa_id === empresa && mesmoNomeCanal(String(r.nome), canal))) erros.canal = 'Canal inexistente.';
      if (Object.keys(erros).length || !vantagens) return;
      fixar('canal', canal); fixar('produto_vantagens_json', JSON.stringify(vantagens));
      if (!atual) { fixar('criado_por_id', usuario.id ?? null); fixar('criado_por_nome', usuario.nome ?? null); }
      else if (atual.pendente_aprovacao && !final.pendente_aprovacao) fixar('ativo', true); // aprovado
      if (final.pendente_aprovacao) fixar('ativo', false);
    },
  },
});
