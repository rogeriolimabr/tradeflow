import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ORIGEM_PRECO } from '../opcoes.js';

/** Linhas do pedido. Quantidade e preço podem ficar vazios num rascunho, mas nunca são inventados. */
export const queroPedidoItens = definirRecurso({
  nome: 'quero_pedido_itens',
  rotulo: 'Produtos dos pedidos',
  singular: 'Produto do pedido',
  icone: 'caixa',
  campoTitulo: 'produto_id',
  ordemPadrao: 'pedido_id',
  descricao: 'Cada produto aparece uma vez por pedido. Depois de confirmar já não se altera.',
  campos: [
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0.001, lista: true },
    { nome: 'preco_unitario_kz', rotulo: 'Preço unitário (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'preco_origem', rotulo: 'Origem do preço', tipo: 'enum', opcoes: ORIGEM_PRECO, lista: true, ajuda: '"Preço de tabela" sem valor usa o preço do catálogo.' },
    { nome: 'desconto_kz', rotulo: 'Desconto (Kz)', tipo: 'moeda', min: 0 },
  ],
  unicos: [['pedido_id', 'produto_id']],
  pendencias: [
    { chave: 'sem_quantidade', rotulo: 'Sem quantidade', teste: (r) => vazio(r.quantidade) },
    { chave: 'sem_preco', rotulo: 'Sem preço', teste: (r) => vazio(r.preco_unitario_kz) },
  ],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      if (final.pedido_id && !erros.pedido_id) {
        try {
          const pedido = servicos.registros.obterNoEscopo(usuario, 'quero_pedidos', final.pedido_id);
          if (pedido.status !== 'RASCUNHO') erros.pedido_id = 'Pedido já confirmado: os produtos já não mudam.';
        } catch { erros.pedido_id = 'Pedido inexistente.'; }
      }
      if (atual && 'pedido_id' in valores && valores.pedido_id !== atual.pedido_id) erros.pedido_id = 'Um produto não muda de pedido.';
      if (!final.produto_id || erros.produto_id) return;
      let produto = null;
      try { produto = servicos.registros.obterNoEscopo(usuario, 'produtos', final.produto_id); } catch { return; }
      if (produto.status !== 'ATIVO') { erros.produto_id = 'Produto inativo ou por aprovar no catálogo.'; return; }
      // Preço: tabela (catálogo), oferta ou negociado — e sempre a dizer de onde veio.
      if (final.preco_origem === 'TABELA' && vazio(final.preco_unitario_kz)) {
        if (vazio(produto.preco_kz)) erros.preco_unitario_kz = 'Este produto não tem preço de tabela: indique o preço negociado.';
        else { valores.preco_unitario_kz = produto.preco_kz; final.preco_unitario_kz = produto.preco_kz; }
      }
      if (!vazio(final.preco_unitario_kz) && vazio(final.preco_origem)) { valores.preco_origem = 'NEGOCIADO'; final.preco_origem = 'NEGOCIADO'; }
      if (vazio(final.preco_unitario_kz) && !vazio(final.preco_origem) && !erros.preco_unitario_kz) { valores.preco_origem = null; final.preco_origem = null; }
    },
  },
});
