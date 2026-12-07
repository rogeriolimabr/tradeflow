// API pública do módulo CRM.
import { op } from '../../nucleo/opcoes.ts';

export const TIPO_CLIENTE = [
  op('CONSUMIDOR', 'Consumidor final', 'cinza'), op('PDV', 'Ponto de venda', 'azul'), op('LOJA', 'Loja', 'azul'),
  op('SALAO_BELEZA', 'Salão de beleza', 'roxo'), op('CANTINA', 'Cantina', 'amarelo'), op('SUPERMERCADO', 'Supermercado', 'azul'),
  op('GROSSISTA', 'Grossista', 'verde'), op('DISTRIBUIDOR', 'Distribuidor', 'verde'), op('REVENDEDOR', 'Revendedor', 'verde'),
  op('HORECA', 'Hotelaria / restauração', 'amarelo'), op('OUTRO', 'Outro', 'cinza'),
];
export const STATUS_CLIENTE = [
  op('PROSPECT', 'Prospect', 'amarelo'), op('EM_NEGOCIACAO', 'Em negociação', 'azul'), op('ATIVO', 'Ativo', 'verde'),
  op('INATIVO', 'Inativo', 'cinza'), op('BLOQUEADO', 'Bloqueado', 'vermelho'),
];
/** Módulo que registou o cliente ou o evento (fonte única partilhada pelo ecossistema). */
export const ORIGEM = [
  op('CRM', 'CRM', 'azul'), op('QUERO', 'QUERO', 'roxo'), op('KUBUKA', 'KubuKa', 'verde'),
  op('TRADEFLOW', 'TradeFlow', 'amarelo'), op('IMPORTACAO', 'Importação', 'cinza'),
];
export const ORIGEM_EVENTO = ORIGEM.filter((o) => o.valor !== 'IMPORTACAO');
export const MODALIDADE = [op('A_VISTA_APENAS', 'Só a pronto', 'cinza'), op('CREDITO_PERMITIDO', 'Crédito permitido', 'verde')];
export const ETAPA = [
  op('PROSPECCAO', 'Prospecção', 'cinza'), op('QUALIFICACAO', 'Qualificação', 'azul'), op('PROPOSTA', 'Proposta', 'azul'),
  op('NEGOCIACAO', 'Negociação', 'amarelo'), op('GANHA', 'Ganha', 'verde'), op('PERDIDA', 'Perdida', 'vermelho'),
];
export const TIPO_INTERACAO = [
  op('PEDIDO', 'Pedido', 'azul'), op('PEDIDO_CANCELADO', 'Pedido cancelado', 'vermelho'), op('ENTREGA', 'Entrega', 'verde'),
  op('ENTREGA_RECUSADA', 'Entrega recusada', 'vermelho'), op('PAGAMENTO', 'Pagamento', 'verde'), op('CHAMADA', 'Chamada', 'cinza'),
  op('WHATSAPP', 'WhatsApp', 'verde'), op('VISITA', 'Visita', 'azul'), op('PROPOSTA', 'Proposta', 'roxo'),
  op('FOLLOWUP', 'Seguimento', 'amarelo'), op('NOTA', 'Nota', 'cinza'),
];
/** Tipos que uma pessoa regista à mão; os outros são gerados pelos módulos (pedido, entrega…). */
export const INTERACOES_MANUAIS = ['CHAMADA', 'WHATSAPP', 'VISITA', 'PROPOSTA', 'FOLLOWUP', 'NOTA'];
