import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { queroPedidos } from './recursos/pedidos.js';
import { queroPedidoItens } from './recursos/pedido-itens.js';
import { queroDemandas } from './recursos/demandas.js';
import { queroOfertas } from './recursos/ofertas.js';

/** QUERO (@quer_oapp): demandas, ofertas e pedidos — sobre os clientes do CRM, o catálogo e o stock do KubuKa. */
export const quero = definirModulo({
  nome: 'quero',
  rotulo: 'QUERO',
  recursos: [queroPedidos, queroPedidoItens, queroDemandas, queroOfertas],
  permissoes: {
    gestor: { quero_pedidos: ['ler', 'criar', 'editar'], quero_pedido_itens: ACOES_CRUD, quero_demandas: ACOES_CRUD, quero_ofertas: ACOES_CRUD },
    supervisor: { quero_pedidos: ['ler', 'criar', 'editar'], quero_pedido_itens: ACOES_CRUD, quero_demandas: SO_LEITURA, quero_ofertas: SO_LEITURA },
    promotor: { quero_pedidos: ['ler', 'criar'], quero_pedido_itens: ['ler', 'criar', 'editar', 'arquivar'] },
    cliente: { quero_pedidos: SO_LEITURA, quero_pedido_itens: SO_LEITURA, quero_demandas: SO_LEITURA, quero_ofertas: SO_LEITURA },
  },
});
