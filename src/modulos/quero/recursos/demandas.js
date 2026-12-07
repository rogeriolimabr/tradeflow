import { definirRecurso } from '../../../nucleo/definir.ts';
import { STATUS_DEMANDA, CONDICAO } from '../opcoes.js';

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
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'dataHora' },
  ],
  distribuicoes: [{ titulo: 'Demandas por situação', campo: 'status' }],
});
