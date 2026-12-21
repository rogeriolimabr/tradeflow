import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { queroPedidos } from './recursos/pedidos.js';
import { queroPedidoItens } from './recursos/pedido-itens.js';
import { queroDemandas } from './recursos/demandas.js';
import { queroOfertas } from './recursos/ofertas.js';
import { queroPagamentos, queroDespesas } from './recursos/financeiro.ts';
import { queroVendas, queroEventosVenda } from './recursos/vendas.ts';
import { queroReembolsos } from './recursos/reembolsos.ts';
import { queroMetasComerciais } from './recursos/metas-comerciais.ts';
import { queroDevolucoesCliente } from './recursos/devolucoes-cliente.ts';
import { queroUsoAssistente } from './recursos/uso-assistente.ts';

/** QUERO (@quer_oapp): demandas, ofertas e pedidos — sobre os clientes do CRM, o catálogo e o stock do KubuKa. */
export const quero = definirModulo({
  nome: 'quero',
  rotulo: 'QUERO',
  icone: 'carrinho',
  descricao: 'Pedidos, vendas, entregas e devoluções.',
  cor: 'laranja',
  recursos: [queroPedidos, queroPedidoItens, queroDemandas, queroOfertas, queroPagamentos, queroDespesas, queroVendas, queroEventosVenda, queroReembolsos, queroMetasComerciais, queroDevolucoesCliente, queroUsoAssistente],
  permissoes: {
    gestor: { quero_pedidos: ['ler', 'criar', 'editar'], quero_pedido_itens: ACOES_CRUD, quero_demandas: ACOES_CRUD, quero_ofertas: ACOES_CRUD, quero_pagamentos: ['ler', 'criar', 'editar'], quero_despesas: ['ler', 'criar', 'editar'], quero_vendas: ['ler', 'criar', 'editar'], quero_eventos_venda: ['ler'], quero_reembolsos: ['ler', 'criar', 'editar'], quero_metas_comerciais: ['ler'], quero_devolucoes_cliente: ['ler', 'criar'], quero_uso_assistente: ['ler', 'criar', 'ver_todos'] },
    supervisor: { quero_pedidos: ['ler', 'criar', 'editar'], quero_pedido_itens: ACOES_CRUD, quero_demandas: SO_LEITURA, quero_ofertas: SO_LEITURA, quero_metas_comerciais: ['ler'], quero_devolucoes_cliente: ['ler', 'criar'], quero_uso_assistente: ['ler', 'criar'] },
    promotor: { quero_pedidos: ['ler', 'criar'], quero_pedido_itens: ['ler', 'criar', 'editar', 'arquivar'] },
    cliente: { quero_pedidos: SO_LEITURA, quero_pedido_itens: SO_LEITURA, quero_demandas: SO_LEITURA, quero_ofertas: SO_LEITURA },
  },
});
