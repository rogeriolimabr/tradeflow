import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { motivoSemCredito } from '../regras.js';
import { CANAL, STATUS_PEDIDO, PAGAMENTO, CAMPOS_SEMPRE_EDITAVEIS } from '../opcoes.js';

const servico = (fn) => (ctx) => ctx.servicos.quero[fn](ctx.usuario, ctx.registro.id);

/**
 * Pedido (QUERO, WhatsApp, Instagram, loja ou vendedor). O cliente é SEMPRE um cliente do CRM e os
 * produtos SEMPRE do catálogo. Confirmar baixa o stock no KubuKa, cria a entrega e escreve no histórico do cliente.
 */
export const queroPedidos = definirRecurso({
  nome: 'quero_pedidos',
  rotulo: 'Pedidos',
  singular: 'Pedido',
  icone: 'carrinho',
  campoTitulo: 'numero',
  ordemPadrao: '-numero',
  descricao: 'Do rascunho à entrega. Sem quantidade e preço reais em todas as linhas o pedido não confirma.',
  campos: [
    { nome: 'numero', rotulo: 'Número', tipo: 'texto', somenteLeitura: true, lista: true, busca: true },
    { nome: 'cliente_id', rotulo: 'Cliente (CRM)', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_PEDIDO, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'canal', rotulo: 'Canal', tipo: 'enum', opcoes: CANAL, obrigatorio: true, padrao: 'VENDEDOR', lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja (PDV)', tipo: 'ref', ref: 'lojas', filtro: true },
    { nome: 'vendedor_id', rotulo: 'Vendedor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'modalidade_pagamento', rotulo: 'Pagamento', tipo: 'enum', opcoes: PAGAMENTO },
    { nome: 'endereco_entrega', rotulo: 'Morada de entrega', tipo: 'textoLongo' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
    { nome: 'motivo_cancelamento', rotulo: 'Motivo do cancelamento', tipo: 'textoLongo', ajuda: 'Obrigatório para cancelar.' },
    { nome: 'confirmado_em', rotulo: 'Confirmado em', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'aprovado_por', rotulo: 'Aprovado por', tipo: 'texto', somenteLeitura: true },
    { nome: 'aprovado_em', rotulo: 'Aprovado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'prazo_dias', rotulo: 'Prazo de crédito (dias)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'data_vencimento', rotulo: 'Vencimento', tipo: 'data', somenteLeitura: true, lista: true },
    { nome: 'cancelado_em', rotulo: 'Cancelado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'numero_origem', rotulo: 'Número no sistema antigo', tipo: 'texto', somenteLeitura: true, busca: true },
    { nome: 'demanda_id', rotulo: 'Demanda (QUERO)', tipo: 'ref', ref: 'quero_demandas', somenteLeitura: true },
    { nome: 'oferta_id', rotulo: 'Oferta aceite', tipo: 'ref', ref: 'quero_ofertas', somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', somenteLeitura: true, oculto: true },
  ],
  pendencias: [
    { chave: 'rascunho', rotulo: 'Rascunho por confirmar', teste: (r) => r.status === 'RASCUNHO' },
    { chave: 'parcial', rotulo: 'Entregue em parte', teste: (r) => r.status === 'PARCIAL' },
  ],
  distribuicoes: [{ titulo: 'Pedidos por situação', campo: 'status' }, { titulo: 'Pedidos por canal', campo: 'canal' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, definir, servicos }) {
      if ((!atual || atual.status === 'RASCUNHO') && !definir?.status && final.modalidade_pagamento === 'CREDITO' && final.cliente_id && !erros.cliente_id) {
        const motivo = motivoSemCredito(servicos.registros.filtrar(usuario, 'crm_condicoes_pagamento', { cliente_id: final.cliente_id, ativo: 'true' })[0]);
        if (motivo) erros.modalidade_pagamento = motivo;
      }
      if (!atual || definir?.status || atual.status === 'RASCUNHO') return;
      for (const k of Object.keys(valores)) if (!CAMPOS_SEMPRE_EDITAVEIS.includes(k)) erros[k] = 'Pedido já confirmado: este campo já não muda.';
    },
    aoCriar({ registro, usuario, servicos }) {
      if (!registro.numero) registro.numero = servicos.quero.proximoNumero(usuario, registro.empresa_id);
      registro.request_id ??= `ui-${registro.id}`;
      registro.status ??= 'RASCUNHO';
    },
  },
  acoes: [
    { chave: 'submeter', rotulo: 'Enviar para aprovação', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'RASCUNHO', executar: servico('submeter') },
    { chave: 'aprovar', rotulo: 'Aprovar pedido', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'ENVIADO', executar: servico('aprovar') },
    { chave: 'rejeitar', rotulo: 'Rejeitar pedido', icone: 'alerta', permissao: 'editar', visivel: (r) => ['ENVIADO', 'APROVADO'].includes(r.status) && !vazio(r.motivo_cancelamento), executar: servico('rejeitar') },
    { chave: 'confirmar', rotulo: 'Confirmar pedido', icone: 'acao', permissao: 'editar', visivel: (r) => ['RASCUNHO', 'APROVADO'].includes(r.status), executar: servico('confirmar'),
      confirmar: { titulo: 'Confirmar o pedido?', texto: 'Baixa o stock no armazém principal, cria a entrega e regista no histórico do cliente. Os produtos deixam de poder ser alterados.', rotulo: 'Confirmar' } },
    { chave: 'nova_entrega', rotulo: 'Planear entrega', icone: 'caminhao', permissao: 'editar', visivel: (r) => ['CONFIRMADO', 'PARCIAL'].includes(r.status), executar: servico('novaEntrega') },
    { chave: 'cancelar', rotulo: 'Cancelar pedido', icone: 'alerta', permissao: 'editar', visivel: (r) => ['RASCUNHO', 'ENVIADO', 'APROVADO', 'CONFIRMADO'].includes(r.status) && !vazio(r.motivo_cancelamento), executar: servico('cancelar'),
      confirmar: { titulo: 'Cancelar o pedido?', texto: 'Se já tinha entrega planeada, ela é cancelada e o stock volta ao armazém.', rotulo: 'Cancelar pedido' } },
  ],
});
