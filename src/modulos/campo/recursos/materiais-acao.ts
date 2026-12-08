import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { custoTotalMaterial } from '../acoes.ts';


/**
 * Materiais da ação (réplica de Acao.materiais): item, quantidades, custo unitário (Kz inteiro), fornecedor, entrega,
 * estado e local fixo com GPS. O custo total é sempre calculado aqui (quantidade necessária × custo unitário).
 */
export const materiaisAcao = definirRecurso({
  nome: 'materiais_acao',
  rotulo: 'Materiais da ação',
  singular: 'Material da ação',
  icone: 'caixa',
  campoTitulo: 'item',
  ordemPadrao: 'item',
  descricao: 'Materiais necessários a cada ação, com custo, estado e local de colocação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'item', rotulo: 'Material', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'qtd_necessaria', rotulo: 'Quantidade necessária', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'qtd_disponivel', rotulo: 'Quantidade disponível', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'custo_unitario', rotulo: 'Custo unitário (Kz)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'custo_total', rotulo: 'Custo total (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true, somenteLeitura: true, ajuda: 'Calculado: quantidade necessária × custo unitário.' },
    { nome: 'fornecedor', rotulo: 'Fornecedor', tipo: 'texto', max: 120 },
    { nome: 'data_entrega_prevista', rotulo: 'Entrega prevista', tipo: 'data' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('POR_ENCOMENDAR', 'Por encomendar', 'cinza'), op('ENCOMENDADO', 'Encomendado', 'azul'), op('RECEBIDO', 'Recebido', 'amarelo'), op('DISTRIBUIDO', 'Distribuído', 'verde')], padrao: 'POR_ENCOMENDAR', lista: true, filtro: true },
    { nome: 'local_colocacao', rotulo: 'Local de colocação (loja/zona)', tipo: 'texto', max: 200 },
    { nome: 'gps_lat', rotulo: 'Latitude do local fixo', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'gps_lng', rotulo: 'Longitude do local fixo', tipo: 'coordenada', min: -180, max: 180 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      if (atual && 'acao_id' in valores && valores.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { if (!erros.acao_id) erros.acao_id = 'Ação inexistente.'; return; }
      const total = custoTotalMaterial(Number(final.qtd_necessaria ?? 0), Number(final.custo_unitario ?? 0));
      valores.custo_total = total; final.custo_total = total;
    },
  },
});
