import { definirRecurso } from '../../../nucleo/definir.ts';
import { STATUS_OFERTA } from '../opcoes.js';

/** Resposta de um vendedor a uma demanda: produto do seu catálogo e preço (uma oferta sem preço não existe). */
export const queroOfertas = definirRecurso({
  nome: 'quero_ofertas',
  rotulo: 'Ofertas',
  singular: 'Oferta',
  icone: 'etiqueta',
  campoTitulo: 'produto_id',
  ordemPadrao: '-criado_em',
  descricao: 'Uma oferta ativa por vendedor e demanda; aceitar gera o pedido com o preço da oferta.',
  campos: [
    { nome: 'demanda_id', rotulo: 'Demanda', tipo: 'ref', ref: 'quero_demandas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true },
    { nome: 'preco_unitario_kz', rotulo: 'Preço unitário (Kz)', tipo: 'moeda', min: 0, obrigatorio: true, lista: true },
    { nome: 'quantidade_disponivel', rotulo: 'Quantidade disponível', tipo: 'numero', min: 0.001 },
    { nome: 'prazo_entrega_horas', rotulo: 'Prazo de entrega (horas)', tipo: 'inteiro', min: 1 },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_OFERTA, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  regras: {
    aoCriar({ registro }) { registro.status ??= 'ENVIADA'; },
  },
  acoes: [
    { chave: 'aceitar', rotulo: 'Aceitar e criar pedido', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'ENVIADA',
      executar: (ctx) => ctx.servicos.quero.aceitarOferta(ctx.usuario, ctx.registro.id),
      confirmar: { titulo: 'Aceitar esta oferta?', texto: 'As outras ofertas da demanda ficam recusadas e é criado um pedido (rascunho) com o preço da oferta.', rotulo: 'Aceitar' } },
  ],
});
