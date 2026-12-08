import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { STATUS_DEMANDA, CONDICAO } from '../opcoes.js';
import { lerConvidados } from '../negociacao.ts';

/** O comprador diz o que quer (leilão inverso); os vendedores respondem com ofertas. */
export const queroDemandas = definirRecurso({
  nome: 'quero_demandas',
  rotulo: 'Demandas',
  singular: 'Demanda',
  icone: 'acao',
  campoTitulo: 'descricao',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de compra publicados pelos clientes. Quantidade vazia = "a combinar".',
  campos: [
    { nome: 'descricao', rotulo: 'O que procura', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'cliente_id', rotulo: 'Cliente (CRM)', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'produtos' },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0.001, lista: true },
    { nome: 'preco_maximo_kz', rotulo: 'Preço máximo (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'condicao', rotulo: 'Condição', tipo: 'enum', opcoes: CONDICAO },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_DEMANDA, padrao: 'ABERTA', lista: true, filtro: true },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 60, filtro: false, busca: true },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 40 },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'expira_em', rotulo: 'Expira em (prazo final)', tipo: 'dataHora' },
    { nome: 'visibilidade', rotulo: 'Visibilidade', tipo: 'enum', opcoes: [op('PUBLICA', 'Pública', 'verde'), op('CONVIDADOS', 'Só convidados', 'azul')], padrao: 'PUBLICA', filtro: true },
    { nome: 'convidados', rotulo: 'Vendedores convidados (ids, separados por vírgula)', tipo: 'textoLongo' },
  ],
  distribuicoes: [{ titulo: 'Demandas por situação', campo: 'status' }],
  regras: {
    antesDeGravar({ final, valores }) {
      // Réplica do Base44: demanda só para convidados exige pelo menos um convidado; lista normalizada, sem repetidos.
      const ids = lerConvidados(final.convidados);
      if (final.visibilidade === 'CONVIDADOS' && ids.length === 0) throw Object.assign(new Error('Indique pelo menos um vendedor convidado'), { status: 400 });
      if ('convidados' in valores || final.convidados) { valores.convidados = ids.join(','); final.convidados = ids.join(','); }
    },
  },
  acoes: [
    { chave: 'marcar_ofertas_vistas', rotulo: 'Marcar ofertas como vistas', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'ABERTA' || r.status === 'EM_NEGOCIACAO',
      executar: (ctx) => ctx.servicos.quero.marcarOfertasVistas(ctx.usuario, ctx.registro.id) },
  ],
});
