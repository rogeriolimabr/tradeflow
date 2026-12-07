import { definirRecurso } from '../../../nucleo/definir.ts';
import { TIPO_INTERACAO, ORIGEM_EVENTO, INTERACOES_MANUAIS } from '../opcoes.js';

/**
 * Histórico do cliente: tudo o que aconteceu, venha do CRM, do QUERO ou do KubuKa.
 * Só se acrescenta (a base de dados recusa alterar ou apagar). Eventos de pedido/entrega
 * são escritos pelos módulos; à mão só chamadas, visitas, notas…
 */
export const crmInteracoes = definirRecurso({
  nome: 'crm_interacoes',
  rotulo: 'Histórico de clientes',
  singular: 'Interação',
  icone: 'grupo',
  campoTitulo: 'resumo',
  ordemPadrao: '-em',
  descricao: 'Linha do tempo de cada cliente (pedidos, entregas, chamadas…). Nada se apaga.',
  campos: [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_INTERACAO, obrigatorio: true, lista: true, filtro: true, opcoesPermitidas: () => INTERACOES_MANUAIS },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'texto', obrigatorio: true, max: 300, lista: true, busca: true },
    { nome: 'valor_kz', rotulo: 'Valor (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'em', rotulo: 'Quando', tipo: 'dataHora', lista: true },
    { nome: 'origem_modulo', rotulo: 'Módulo', tipo: 'enum', opcoes: ORIGEM_EVENTO, padrao: 'CRM', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'referencia_recurso', rotulo: 'Registo de origem', tipo: 'texto', somenteLeitura: true, oculto: true },
    { nome: 'referencia_id', rotulo: 'Id de origem', tipo: 'texto', somenteLeitura: true, oculto: true },
  ],
  distribuicoes: [{ titulo: 'Interações por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, falhar, definir }) {
      if (atual) falhar(409, 'O histórico do cliente não se altera: acrescente uma nova interação.');
      if (!INTERACOES_MANUAIS.includes(final.tipo) && !definir?.referencia_id) erros.tipo = 'Este tipo é registado automaticamente pelos módulos.';
      if (!final.em) { valores.em = new Date().toISOString(); final.em = valores.em; }
    },
  },
});
