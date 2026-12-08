import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, dataDeLuanda } from '../regras.js';
import { derivarAcaoPorLojaData } from '../vinculo-acao.ts';
import { lerLojasDoDia } from './roteiros-diarios.ts';
import { TETO_VENDA_KZ, validarVenda } from '../vendas.ts';

/**
 * Vendas diárias da loja (réplica de VendaCampo/VendasDiario do Base44): uma linha por produto, loja e dia.
 * O total é sempre calculado aqui; repetir o envio (client_id) ou o mesmo produto no mesmo dia não duplica.
 */
export const vendas = definirRecurso({
  nome: 'vendas',
  rotulo: 'Vendas diárias',
  singular: 'Venda',
  icone: 'checklist',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-data',
  descricao: 'Quantidade vendida por produto em cada loja e dia, declarada pela equipa de campo.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'produtos', lista: true, filtro: true },
    { nome: 'produto_nome', rotulo: 'Produto (nome)', tipo: 'texto', max: 200, lista: true, busca: true, ajuda: 'Só quando o produto não está no catálogo.' },
    { nome: 'quantidade', rotulo: 'Quantidade vendida', tipo: 'numero', min: 0, obrigatorio: true, lista: true },
    { nome: 'preco_unitario_kz', rotulo: 'Preço unitário (Kz)', tipo: 'moeda', min: 0, obrigatorio: true, lista: true },
    { nome: 'valor_total_kz', rotulo: 'Valor total (Kz)', tipo: 'moeda', min: 0, somenteLeitura: true, lista: true, ajuda: 'Calculado: quantidade × preço unitário.' },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', somenteLeitura: true, filtro: true, ajuda: 'Derivada pela loja e data (ação ativa que inclui a loja); vazio = sem ação.' },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 500 },
    { nome: 'motivo_excecao_admin', rotulo: 'Motivo da exceção do administrador', tipo: 'texto', max: 300 },
    { nome: 'estado_validacao', rotulo: 'Estado de validação', tipo: 'enum', opcoes: [op('DECLARADA', 'Declarada', 'amarelo'), op('REVISTA', 'Revista', 'verde')], padrao: 'DECLARADA', filtro: true },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id'], ['data', 'loja_id', 'produto_id']],
  escopo: escopoDoColaborador,
  validar: (r) => validarVenda(r),
  pendencias: [
    { chave: 'fora_catalogo', rotulo: 'Produto fora do catálogo', teste: (r) => vazio(r.produto_id) },
    { chave: 'por_rever', rotulo: 'Por rever', teste: (r) => r.estado_validacao !== 'REVISTA' },
  ],
  distribuicoes: [{ titulo: 'Vendas por estado', campo: 'estado_validacao' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos, pode } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      // O total nunca vem do telemóvel.
      const total = Math.round((Number(final.quantidade) || 0) * (Number(final.preco_unitario_kz) || 0) * 100) / 100;
      if (total > TETO_VENDA_KZ) erros.valor_total_kz = 'Valor total acima do permitido (10 000 000 Kz). Confirme quantidade e preço.';
      valores.valor_total_kz = total; final.valor_total_kz = total;
      if (vazio(final.data)) { valores.data = dataDeLuanda(); final.data = valores.data; }
      // A venda é do dia: depois de gravada só a equipa que vê tudo corrige a data (promotor não retrocede).
      if (atual && 'data' in valores && valores.data !== atual.data && !veEquipa(pode)) erros.data = 'A data da venda não se altera.';
      // Vínculo automático à ação (loja + data + empresa) só na criação; falha de derivação nunca bloqueia a venda.
      if (!atual) {
        const empresaVenda = String(final.empresa_id ?? usuario.empresa_id ?? '');
        const loja = servicos.store.obter('lojas', String(final.loja_id ?? ''));
        let derivada: string | null = null;
        if (loja && empresaVenda) {
          try {
            const acoes = servicos.store.todos('acoes_campo')
              .filter((a) => !a.arquivado && a.empresa_id === empresaVenda)
              .sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)))
              .map((a) => ({
                id: String(a.id), nome: String(a.nome), status: String(a.status), empresa_id: String(a.empresa_id),
                data_inicio: a.data_inicio as string | null, data_fim: a.data_fim as string | null,
                lojas_nomes: (lerLojasDoDia(a.lojas_ids) ?? []).map((id) => String(servicos.store.obter('lojas', id)?.nome ?? '')),
              }));
            derivada = derivarAcaoPorLojaData({ acoes, lojaNome: String(loja.nome ?? ''), empresaId: empresaVenda, data: String(final.data) })?.acao_id || null;
          } catch { derivada = null; }
        }
        valores.acao_id = derivada; final.acao_id = derivada;
      } else if ('acao_id' in valores) { delete valores.acao_id; final.acao_id = atual.acao_id; }
      if (!vazio(final.produto_id)) return; // do catálogo: guarda-se só o id (P5)
      // Produto manual: empresas que exigem catálogo só aceitam com exceção justificada do administrador.
      const empresaId = final.empresa_id ?? usuario.empresa_id;
      const empresa = empresaId ? servicos.store.obter('empresas', String(empresaId)) : null;
      if (empresa?.vendas_catalogo_obrigatorio) {
        if (!ehAdmin(usuario)) erros.produto_id = 'Esta empresa exige produtos do catálogo. Escolha o produto na lista.';
        else if (vazio(final.motivo_excecao_admin)) erros.motivo_excecao_admin = 'Indique o motivo da exceção (fica registado para auditoria).';
      }
    },
  },
});
