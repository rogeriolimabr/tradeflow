import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { kubukaViaturas } from './recursos/viaturas.js';
import { kubukaMotoristas } from './recursos/motoristas.js';
import { kubukaLocais } from './recursos/locais.js';
import { kubukaMovimentos } from './recursos/movimentos.js';
import { kubukaEntregas } from './recursos/entregas.js';
import { kubukaEntregaItens } from './recursos/entrega-itens.js';
import { kubukaAlertas } from './recursos/alertas.ts';
import { kubukaAberturasStock } from './recursos/aberturas.ts';
import { kubukaStockObservado } from './recursos/stock-observado.ts';
import { kubukaChecklistsEntrega } from './recursos/checklists-entrega.ts';
import { kubukaRetornos } from './recursos/retornos.ts';
import { kubukaRastreadores } from './recursos/rastreadores.ts';
import { kubukaDocumentos } from './recursos/documentos.ts';

const LIVRO = ['ler', 'criar'];

/** KUBUKA: frota, motoristas, stock (livro de movimentos) e entregas dos pedidos. */
export const kubuka = definirModulo({
  nome: 'kubuka',
  rotulo: 'KUBUKA',
  icone: 'armazem',
  descricao: 'Stock, lotes e abertura de produto.',
  cor: 'roxo',
  recursos: [kubukaEntregas, kubukaEntregaItens, kubukaMovimentos, kubukaAlertas, kubukaRetornos, kubukaAberturasStock, kubukaStockObservado, kubukaChecklistsEntrega, kubukaLocais, kubukaViaturas, kubukaRastreadores, kubukaDocumentos, kubukaMotoristas],
  permissoes: {
    gestor: {
      kubuka_entregas: ['ler', 'editar'], kubuka_entrega_itens: ['ler', 'editar'], kubuka_movimentos_stock: LIVRO, kubuka_alertas: ['ler', 'criar', 'editar'], kubuka_retornos: ['ler', 'criar', 'editar'], kubuka_aberturas_stock: ['ler', 'criar', 'editar'], kubuka_stock_observado: ['ler', 'criar', 'editar'], kubuka_checklists_entrega: ['ler', 'criar'],
      kubuka_locais_stock: ACOES_CRUD, kubuka_viaturas: ACOES_CRUD, kubuka_rastreadores: ACOES_CRUD, kubuka_documentos: ACOES_CRUD, kubuka_motoristas: ACOES_CRUD,
    },
    supervisor: {
      kubuka_entregas: ['ler', 'editar'], kubuka_entrega_itens: ['ler', 'editar'], kubuka_movimentos_stock: SO_LEITURA, kubuka_alertas: ['ler', 'editar'], kubuka_retornos: ['ler', 'editar'], kubuka_aberturas_stock: SO_LEITURA, kubuka_stock_observado: SO_LEITURA, kubuka_checklists_entrega: SO_LEITURA,
      kubuka_locais_stock: SO_LEITURA, kubuka_viaturas: SO_LEITURA, kubuka_rastreadores: SO_LEITURA, kubuka_documentos: SO_LEITURA, kubuka_motoristas: SO_LEITURA,
    },
    cliente: { kubuka_entregas: SO_LEITURA, kubuka_movimentos_stock: SO_LEITURA, kubuka_locais_stock: SO_LEITURA },
  },
});
