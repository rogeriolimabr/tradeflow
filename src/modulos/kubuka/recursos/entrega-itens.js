import { definirRecurso } from '../../../nucleo/definir.ts';

/** Linhas de cada entrega. A quantidade entregue fica vazia até o motorista confirmar (nunca se assume). */
export const kubukaEntregaItens = definirRecurso({
  nome: 'kubuka_entrega_itens',
  rotulo: 'Itens das entregas',
  singular: 'Item da entrega',
  icone: 'lista',
  campoTitulo: 'pedido_item_id',
  ordemPadrao: 'entrega_id',
  descricao: 'O que cada entrega leva. Antes de confirmar, o motorista pode indicar o que foi entregue ou recusado.',
  campos: [
    { nome: 'entrega_id', rotulo: 'Entrega', tipo: 'ref', ref: 'kubuka_entregas', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'pedido_item_id', rotulo: 'Produto do pedido', tipo: 'ref', ref: 'quero_pedido_itens', somenteLeitura: true, lista: true },
    { nome: 'quantidade_prevista', rotulo: 'Prevista', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'quantidade_entregue', rotulo: 'Entregue', tipo: 'numero', min: 0, lista: true },
    { nome: 'quantidade_recusada', rotulo: 'Recusada', tipo: 'numero', min: 0, lista: true },
  ],
  validar(r) {
    const total = Number(r.quantidade_entregue ?? 0) + Number(r.quantidade_recusada ?? 0);
    return r.quantidade_prevista && total > r.quantidade_prevista ? { quantidade_entregue: 'Entregue + recusada não pode passar da quantidade prevista.' } : {};
  },
  regras: {
    antesDeGravar({ usuario, atual, falhar, definir, servicos }) {
      if (!atual && !definir?.entrega_id) falhar(422, 'Os itens são criados com a entrega.');
      if (atual && !definir?.entrega_id) {
        const entrega = servicos.registros.obterNoEscopo(usuario, 'kubuka_entregas', atual.entrega_id);
        if (!['PLANEADA', 'EM_ROTA'].includes(entrega.status)) falhar(409, 'Entrega encerrada: os itens já não se alteram.');
      }
    },
  },
});
