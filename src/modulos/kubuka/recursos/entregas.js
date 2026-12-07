import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { STATUS_ENTREGA } from '../opcoes.js';

const executar = (fn) => (ctx) => ctx.servicos.kubuka[fn](ctx.usuario, ctx.registro.id);

/** Entrega de um pedido. O estado só muda pelas ações (sair, entregar, recusar, cancelar). */
export const kubukaEntregas = definirRecurso({
  nome: 'kubuka_entregas',
  rotulo: 'Entregas',
  singular: 'Entrega',
  icone: 'caminhao',
  campoTitulo: 'numero',
  ordemPadrao: '-numero',
  descricao: 'Uma entrega ativa por pedido. Recusas e entregas parciais devolvem o stock e ficam no histórico do cliente.',
  campos: [
    { nome: 'numero', rotulo: 'Número', tipo: 'texto', somenteLeitura: true, lista: true, busca: true },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_ENTREGA, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'motorista_id', rotulo: 'Motorista', tipo: 'ref', ref: 'kubuka_motoristas', filtro: true },
    { nome: 'viatura_id', rotulo: 'Viatura', tipo: 'ref', ref: 'kubuka_viaturas', filtro: true },
    { nome: 'local_saida_id', rotulo: 'Sai de', tipo: 'ref', ref: 'kubuka_locais_stock', obrigatorio: true },
    { nome: 'data_prevista', rotulo: 'Data prevista', tipo: 'data', lista: true, filtro: true },
    { nome: 'endereco_entrega', rotulo: 'Morada de entrega', tipo: 'textoLongo', secao: 'Destino' },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90, secao: 'Destino' },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180, secao: 'Destino' },
    { nome: 'saida_em', rotulo: 'Saiu em', tipo: 'dataHora', somenteLeitura: true, secao: 'Execução' },
    { nome: 'entregue_em', rotulo: 'Entregue em', tipo: 'dataHora', somenteLeitura: true, secao: 'Execução' },
    { nome: 'recebedor', rotulo: 'Quem recebeu', tipo: 'texto', max: 80, secao: 'Execução' },
    { nome: 'evidencia_uri', rotulo: 'Comprovativo (foto)', tipo: 'imagem', secao: 'Execução' },
    { nome: 'motivo', rotulo: 'Motivo (recusa, parcial ou cancelamento)', tipo: 'textoLongo', secao: 'Execução' },
  ],
  pendencias: [
    { chave: 'sem_motorista', rotulo: 'Sem motorista', teste: (r) => ['PLANEADA', 'EM_ROTA'].includes(r.status) && vazio(r.motorista_id) },
    { chave: 'atrasada', rotulo: 'Atrasada', teste: (r) => ['PLANEADA', 'EM_ROTA'].includes(r.status) && !!r.data_prevista && r.data_prevista < new Date().toISOString().slice(0, 10) },
  ],
  distribuicoes: [{ titulo: 'Entregas por situação', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, falhar, definir }) {
      if (!atual && !definir?.numero) falhar(422, 'As entregas são criadas a partir de um pedido confirmado (QUERO).');
      if (atual && ['ENTREGUE', 'RECUSADA', 'CANCELADA'].includes(atual.status) && !definir?.status) falhar(409, 'Entrega encerrada: já não se altera.');
    },
  },
  acoes: [
    { chave: 'sair', rotulo: 'Saiu para entrega', icone: 'caminhao', permissao: 'editar', visivel: (r) => r.status === 'PLANEADA', executar: executar('sair') },
    { chave: 'entregar', rotulo: 'Confirmar entrega', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'EM_ROTA', executar: executar('entregar'),
      confirmar: { titulo: 'Confirmar entrega?', texto: 'Linhas sem quantidade entregue contam como entregues por inteiro (menos as recusadas). Se houver recusas, o motivo é obrigatório.', rotulo: 'Confirmar' } },
    { chave: 'recusar', rotulo: 'Cliente recusou', icone: 'alerta', permissao: 'editar', visivel: (r) => r.status === 'EM_ROTA', executar: executar('recusar'),
      confirmar: { titulo: 'Registar recusa total?', texto: 'Preencha antes o motivo na ficha. O stock volta ao local de saída.', rotulo: 'Registar recusa' } },
    { chave: 'cancelar', rotulo: 'Cancelar entrega', icone: 'alerta', permissao: 'editar', visivel: (r) => r.status === 'PLANEADA', executar: executar('cancelar'),
      confirmar: { titulo: 'Cancelar esta entrega?', texto: 'Preencha antes o motivo na ficha. O stock volta ao local de saída e o pedido fica à espera de nova entrega.', rotulo: 'Cancelar entrega' } },
  ],
});
