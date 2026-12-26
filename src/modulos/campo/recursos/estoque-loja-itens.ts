import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { calcularItemEstoque, erroCorrigirContagem } from '../estoque-loja.ts';

/**
 * Item de stock da visita à loja (réplica de EstoqueLojaItem do Base44, função estoqueLoja): um produto lido numa loja da ação, com frente,
 * armazém, preço, validade e vendas. Stock, rutura e cobertura em dias são calculados no servidor; ação, empresa, promotora e dia (por omissão hoje)
 * também. A promotora corrige os seus só no próprio dia; depois só a supervisão. Não se arquiva.
 */
export const estoqueLojaItens = definirRecurso({
  nome: 'estoque_loja_itens',
  rotulo: 'Stock por visita',
  singular: 'Item de stock da visita',
  icone: 'caixa',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-data',
  descricao: 'Produtos lidos em cada loja numa visita: stock, rutura, preços, validade e cobertura.',
  campos: [
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'texto', max: 80, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'ponto', rotulo: 'Loja', tipo: 'texto', max: 120, obrigatorio: true, lista: true, busca: true, filtro: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto (id)', tipo: 'texto', max: 80 },
    { nome: 'produto_nome', rotulo: 'Produto', tipo: 'texto', max: 140, obrigatorio: true, lista: true, busca: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 80 },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 80 },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 10, padrao: 'UN' },
    { nome: 'estoque_qtd', rotulo: 'Quantidade na prateleira', tipo: 'numero', min: 0 },
    { nome: 'frente_unidades', rotulo: 'Frente (unidades)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'armazem_unidades', rotulo: 'Armazém (unidades)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'stock_unidades', rotulo: 'Stock total', tipo: 'numero', min: 0, padrao: 0, lista: true },
    { nome: 'stock_minimo', rotulo: 'Stock mínimo', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'rutura', rotulo: 'Em rutura', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'pvp_praticado', rotulo: 'PVP praticado (Kz)', tipo: 'moeda', min: 0, padrao: 0 },
    { nome: 'pvp_referencia', rotulo: 'PVP de referência (Kz)', tipo: 'moeda', min: 0, padrao: 0 },
    { nome: 'validade', rotulo: 'Validade', tipo: 'data' },
    { nome: 'frente_facas', rotulo: 'Frentes (facings)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'vendas_unidades', rotulo: 'Vendas (unidades)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'preco_concorrente', rotulo: 'Preço do concorrente (Kz)', tipo: 'moeda', min: 0, padrao: 0 },
    { nome: 'concorrente_nome', rotulo: 'Concorrente', tipo: 'texto', max: 80 },
    { nome: 'dias_cobertura', rotulo: 'Cobertura (dias)', tipo: 'numero', min: 0, somenteLeitura: true, lista: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 400 },
  ],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of ['acao_id', 'colaborador_id', 'data', 'ponto']) if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Não se altera depois de criado.'; return; }
        const e = erroCorrigirContagem({ veEquipa: veEquipa(pode), dataContagem: String(atual.data ?? ''), hoje: dataDeLuanda() });
        if (e) { erros.data = e; return; }
      } else {
        const e = fixarColaborador(ctx);
        if (e) { erros.colaborador_id = e; return; }
        fixar('data', dataDeLuanda());
      }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      fixar('acao_nome', String(acao.nome ?? ''));
      fixar('ponto', String(final.ponto).trim());
      fixar('produto_nome', String(final.produto_nome).trim());
      // Na edição só se recalcula quando vem algo do stock ou a própria rutura; o resto (ex.: observações) não mexe no calculado.
      const mexeStock = ['estoque_qtd', 'frente_unidades', 'armazem_unidades', 'stock_unidades', 'vendas_unidades', 'rutura'].some((k) => k in valores);
      if (atual && !mexeStock) return;
      const n = (k: string) => (vazio(final[k]) ? 0 : Number(final[k]));
      // Rutura marcada à mão: a enviada agora; se não vem, a guardada só conta quando havia stock (rutura com stock > 0 só pode ter sido marcada).
      const marcada = 'rutura' in valores ? valores.rutura === true : !!atual && atual.rutura === true && Number(atual.stock_unidades) > 0;
      // Sem nenhum campo de stock no pedido (ex.: só vendas ou só rutura), mantém-se o stock guardado em vez de o zerar.
      const trazStock = ['estoque_qtd', 'frente_unidades', 'armazem_unidades', 'stock_unidades'].some((k) => k in valores);
      const stockBase = 'stock_unidades' in valores ? n('stock_unidades') : atual && !trazStock ? Number(atual.stock_unidades ?? 0) : 0;
      const item = calcularItemEstoque({
        estoqueQtd: vazio(final.estoque_qtd) ? null : Number(final.estoque_qtd),
        frente: n('frente_unidades'), armazem: n('armazem_unidades'),
        stockInformado: stockBase, // só vale o stock enviado agora; sem campos de stock no pedido, o guardado
        rutura: marcada, vendas: n('vendas_unidades'),
      });
      fixar('stock_unidades', item.stock); fixar('rutura', item.rutura); fixar('dias_cobertura', item.cobertura);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um item de stock da visita não se arquiva.'); },
  },
});
