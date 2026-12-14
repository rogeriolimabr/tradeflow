import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';

const STATUS = [op('PROSPECT', 'Prospeto', 'cinza'), op('EM_NEGOCIACAO', 'Em negociação', 'amarelo'), op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'vermelho')];
const MAX_JSON = 8000;

/**
 * Levantamento comercial do cliente (réplica de LevantamentoCliente do Base44): o vendedor regista o que o cliente DECLARA
 * (origens de compra, contactos, morada); nunca são vendas, compras ou recebimentos. Cliente da mesma empresa; nome do cliente,
 * conta contratante, vendedor, hora, origem dos dados («DECLARACAO_DO_CLIENTE») e ambiente vêm do servidor; só `ver_todos` vê os
 * de outros vendedores; `origens_json` é um objeto ou lista JSON; o reenvio (mesmo request_id) não duplica; depois de gravado
 * não se altera nem se arquiva.
 */
export const crmLevantamentosCliente = definirRecurso({
  nome: 'crm_levantamentos_cliente',
  rotulo: 'Levantamentos de clientes',
  singular: 'Levantamento de cliente',
  icone: 'checklist',
  campoTitulo: 'cliente_nome',
  ordemPadrao: '-data_hora',
  descricao: 'O que o cliente declara ao vendedor: tipo de estabelecimento, contactos e origens de compra. Não são movimentos da operação.',
  campos: [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', max: 120, somenteLeitura: true, lista: true, busca: true },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'vendedor_user_id', rotulo: 'Vendedor (utilizador)', tipo: 'texto', max: 64, somenteLeitura: true, filtro: true },
    { nome: 'vendedor_nome', rotulo: 'Vendedor', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'tipo_estabelecimento', rotulo: 'Tipo de estabelecimento', tipo: 'texto', max: 80, lista: true },
    { nome: 'responsavel', rotulo: 'Responsável', tipo: 'texto', max: 120 },
    { nome: 'responsavel_funcao', rotulo: 'Função do responsável', tipo: 'texto', max: 80 },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'telefone' },
    { nome: 'whatsapp', rotulo: 'WhatsApp', tipo: 'telefone' },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 80, secao: 'Morada' },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 80, secao: 'Morada' },
    { nome: 'bairro', rotulo: 'Bairro', tipo: 'texto', max: 120, secao: 'Morada' },
    { nome: 'endereco_referencia', rotulo: 'Endereço de referência', tipo: 'texto', max: 300, secao: 'Morada' },
    { nome: 'status_comercial', rotulo: 'Situação comercial', tipo: 'enum', opcoes: STATUS, lista: true, filtro: true },
    { nome: 'origens_json', rotulo: 'Origens de compra (JSON)', tipo: 'textoLongo', max: MAX_JSON, ajuda: 'Fornecedor, marcas, frequência, quantidade e valor aproximados, condição de pagamento, dificuldades e interesse — declarados pelo cliente.' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 2000 },
    { nome: 'origem_dados', rotulo: 'Origem dos dados', tipo: 'texto', max: 40, padrao: 'DECLARACAO_DO_CLIENTE', somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do pedido', tipo: 'texto', obrigatorio: true, max: 80, ajuda: 'Evita duplicar o levantamento ao reenviar.' },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
  ],
  unicos: [['request_id']],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'crm_levantamentos_cliente') || r.vendedor_user_id === usuario.id,
  distribuicoes: [{ titulo: 'Levantamentos por situação', campo: 'status_comercial' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if (!pode(usuario, 'ver_todos', 'crm_levantamentos_cliente') && atual.vendedor_user_id !== usuario.id) falhar(403, 'Levantamento de outro vendedor.');
        falhar(409, 'O levantamento já foi gravado: as declarações do cliente não se alteram.');
        return;
      }
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('crm_clientes', String(final.cliente_id));
      if (!cliente) return falhar(422, 'Cliente inexistente.');
      if (String(cliente.empresa_id ?? '') !== empresa) return falhar(403, 'O cliente é de outra empresa.');
      if (cliente.arquivado) return falhar(409, 'O cliente está arquivado.');
      if (servicos.store.todos('crm_levantamentos_cliente').some((r) => r.empresa_id === empresa && r.request_id === final.request_id)) erros.request_id = 'Este levantamento já foi registado.';
      fixar('cliente_nome', String(cliente.nome ?? ''));
      fixar('conta_contratante_id', vazio(cliente.conta_contratante_id) ? null : String(cliente.conta_contratante_id));
      fixar('vendedor_user_id', usuario.id);
      fixar('vendedor_nome', usuario.nome ?? null);
      fixar('data_hora', new Date().toISOString());
      fixar('origem_dados', 'DECLARACAO_DO_CLIENTE');
      fixar('is_teste', false);
      if (!vazio(final.origens_json)) {
        try {
          const j: unknown = JSON.parse(String(final.origens_json)); // tipo-unknown: JSON ainda não validado
          if (j === null || typeof j !== 'object') erros.origens_json = 'As origens de compra têm de ser um objeto ou uma lista JSON.';
        } catch { erros.origens_json = 'As origens de compra não são JSON válido.'; }
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um levantamento de cliente não se arquiva.'); },
  },
});
