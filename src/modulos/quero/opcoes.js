// API pública do módulo QUERO (@quer_oapp).
import { op } from '../../nucleo/opcoes.ts';

export const CANAL = [
  op('APP', 'Aplicação QUERO', 'roxo'), op('WHATSAPP', 'WhatsApp', 'verde'), op('INSTAGRAM', 'Instagram', 'roxo'),
  op('TELEFONE', 'Telefone', 'cinza'), op('LOJA', 'Loja', 'azul'), op('VENDEDOR', 'Vendedor', 'amarelo'),
];
export const STATUS_PEDIDO = [
  op('RASCUNHO', 'Rascunho', 'cinza'), op('ENVIADO', 'Enviado para aprovação', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('REJEITADO', 'Rejeitado', 'vermelho'), op('CONFIRMADO', 'Confirmado', 'azul'), op('EM_ENTREGA', 'Em entrega', 'amarelo'),
  op('ENTREGUE', 'Entregue', 'verde'), op('PARCIAL', 'Entregue em parte', 'amarelo'), op('CANCELADO', 'Cancelado', 'vermelho'),
];
export const PAGAMENTO = [op('A_VISTA', 'A pronto', 'verde'), op('CREDITO', 'A crédito', 'amarelo')];
/** De onde veio o preço — nunca há preço "inventado". */
export const ORIGEM_PRECO = [op('TABELA', 'Preço de tabela', 'cinza'), op('OFERTA', 'Da oferta aceite', 'roxo'), op('NEGOCIADO', 'Negociado', 'amarelo')];
export const STATUS_DEMANDA = [
  op('ABERTA', 'Aberta', 'verde'), op('EM_NEGOCIACAO', 'Em negociação', 'azul'), op('ACEITE', 'Aceite', 'roxo'),
  op('EXPIRADA', 'Expirada', 'cinza'), op('CANCELADA', 'Cancelada', 'vermelho'),
];
export const CONDICAO = [op('NOVO', 'Novo'), op('USADO', 'Usado'), op('INDIFERENTE', 'Indiferente')];
export const STATUS_OFERTA = [
  op('ENVIADA', 'Enviada', 'azul'), op('VISTA', 'Vista', 'roxo'), op('ACEITE', 'Aceite', 'verde'), op('RECUSADA', 'Recusada', 'vermelho'),
  op('RETIRADA', 'Retirada', 'cinza'), op('EXPIRADA', 'Expirada', 'cinza'),
];
/** Estados em que o cabeçalho do pedido ainda se edita livremente. */
export const PEDIDO_EDITAVEL = ['RASCUNHO'];
/** Campos que se podem corrigir mesmo depois de confirmar. */
export const CAMPOS_SEMPRE_EDITAVEIS = ['observacoes', 'motivo_cancelamento', 'endereco_entrega'];
