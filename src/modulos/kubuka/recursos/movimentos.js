import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { TIPO_MOVIMENTO, MOVIMENTOS_MANUAIS, MOVIMENTOS_COM_MOTIVO } from '../opcoes.js';

/**
 * Livro de stock: só se acrescenta (a base recusa alterar/apagar). O saldo é calculado daqui.
 * Sem contagem de abertura o saldo fica desconhecido; saída maior que o saldo conhecido é recusada.
 */
export const kubukaMovimentos = definirRecurso({
  nome: 'kubuka_movimentos_stock',
  rotulo: 'Movimentos de stock',
  singular: 'Movimento de stock',
  icone: 'movimento',
  campoTitulo: 'tipo',
  ordemPadrao: '-em',
  descricao: 'Entradas, saídas, devoluções e ajustes. Para corrigir, registe um ajuste (nada se apaga).',
  campos: [
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'local_id', rotulo: 'Local', tipo: 'ref', ref: 'kubuka_locais_stock', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_MOVIMENTO, obrigatorio: true, lista: true, filtro: true, opcoesPermitidas: () => MOVIMENTOS_MANUAIS },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0.001, obrigatorio: true, lista: true },
    { nome: 'custo_unitario', rotulo: 'Custo unitário (Kz)', tipo: 'moeda', min: 0 },
    { nome: 'motivo', rotulo: 'Motivo / documento', tipo: 'texto', max: 300, lista: true },
    { nome: 'em', rotulo: 'Quando', tipo: 'dataHora', lista: true },
    { nome: 'origem_modulo', rotulo: 'Módulo', tipo: 'texto', somenteLeitura: true, filtro: false },
    { nome: 'origem_tipo', rotulo: 'Origem', tipo: 'texto', somenteLeitura: true, oculto: true },
    { nome: 'origem_id', rotulo: 'Id de origem', tipo: 'texto', somenteLeitura: true, oculto: true },
  ],
  validar: (r) => (MOVIMENTOS_COM_MOTIVO.includes(r.tipo) && vazio(r.motivo) ? { motivo: 'Ajustes e perdas exigem motivo.' } : {}),
  regras: {
    antesDeGravar({ atual, valores, final, erros, falhar, definir }) {
      if (atual) falhar(409, 'Movimentos de stock não se alteram: registe um ajuste.');
      if (!definir?.origem_tipo && !MOVIMENTOS_MANUAIS.includes(final.tipo)) erros.tipo = 'Este movimento é gerado pelos pedidos e entregas.';
      if (!definir?.origem_modulo) valores.origem_modulo = 'KUBUKA';
      if (vazio(final.em)) valores.em = new Date().toISOString();
    },
  },
});
