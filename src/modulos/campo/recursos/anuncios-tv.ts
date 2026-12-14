import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { errosAnuncioTv } from '../tv.ts';

/**
 * Anúncio da TV TradeFlow (réplica de AnuncioTVCowbell): título, mensagem e tipo obrigatórios, janela exibe_de…exibe_ate (data final não
 * anterior à inicial), autor do servidor. Só a gestão lê e grava. A criação por IA a partir de um ficheiro (estudioTVTradeFlow) fica de fora.
 */
export const anunciosTv = definirRecurso({
  nome: 'anuncios_tv',
  rotulo: 'Anúncios da TV',
  singular: 'Anúncio da TV',
  icone: 'campanha',
  campoTitulo: 'titulo',
  ordemPadrao: 'ordem',
  descricao: 'Avisos e promoções que passam na TV TradeFlow.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'textoLongo', obrigatorio: true, max: 2000 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', obrigatorio: true, padrao: 'info', lista: true, filtro: true, opcoes: [
      op('info', 'Informação', 'azul'), op('alerta', 'Alerta', 'amarelo'), op('urgente', 'Urgente', 'vermelho'), op('promocao', 'Promoção', 'verde'), op('destaque', 'Destaque', 'roxo'),
    ] },
    { nome: 'url_imagem', rotulo: 'Imagem', tipo: 'texto', max: 600 },
    { nome: 'url_video', rotulo: 'Vídeo', tipo: 'texto', max: 600 },
    { nome: 'url_audio', rotulo: 'Áudio', tipo: 'texto', max: 600 },
    { nome: 'link', rotulo: 'Ligação', tipo: 'texto', max: 600 },
    { nome: 'institucional', rotulo: 'Institucional', tipo: 'booleano', padrao: false },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'destaque', rotulo: 'Destaque', tipo: 'booleano', padrao: false, lista: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'exibe_de', rotulo: 'Mostrar a partir de', tipo: 'data', lista: true },
    { nome: 'exibe_ate', rotulo: 'Mostrar até', tipo: 'data', lista: true },
    { nome: 'criado_por_id', rotulo: 'Criado por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'criado_por_nome', rotulo: 'Criado por', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario }) {
      Object.assign(erros, errosAnuncioTv({
        titulo: String(final.titulo ?? ''), mensagem: String(final.mensagem ?? ''), tipo: String(final.tipo ?? ''),
        exibeDe: String(final.exibe_de ?? ''), exibeAte: String(final.exibe_ate ?? ''),
        enderecos: { url_imagem: String(final.url_imagem ?? ''), url_video: String(final.url_video ?? ''), url_audio: String(final.url_audio ?? ''), link: String(final.link ?? '') },
      }));
      if (Object.keys(erros).length) return;
      valores.titulo = String(final.titulo).trim(); final.titulo = valores.titulo;
      if (!atual) { valores.criado_por_id = usuario.id ?? null; final.criado_por_id = usuario.id ?? null; valores.criado_por_nome = usuario.nome ?? null; final.criado_por_nome = usuario.nome ?? null; }
    },
  },
});
