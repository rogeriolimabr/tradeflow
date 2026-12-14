import { definirRecurso } from '../../../nucleo/definir.ts';

// tipo-unknown: valor lido de um campo, de qualquer tipo
const vazio = (v: unknown): boolean => v === undefined || v === null || v === '';
const CALCULADOS = ['sku', 'produto_nome', 'cliente_nome', 'conta_contratante_id', 'registado_por'];
const FIXOS = ['visita_id', 'cliente_id', 'produto_id', 'request_id', 'data'];

/**
 * Stock observado na visita (réplica de StockObservado): o que o repositor viu na prateleira (quantidade, ruptura,
 * preço praticado, concorrente). Visita e cliente da própria empresa; SKU, nome e conta vêm do servidor; quem
 * registou fica carimbado; o `request_id` evita duplicar o reenvio. Não altera o saldo oficial do produto.
 */
export const kubukaStockObservado = definirRecurso({
  nome: 'kubuka_stock_observado',
  rotulo: 'Stock observado',
  singular: 'Stock observado',
  icone: 'armazem',
  campoTitulo: 'produto_nome',
  ordemPadrao: '-data',
  descricao: 'Quantidade, ruptura e preço vistos na prateleira durante a visita. Não altera o saldo oficial.',
  campos: [
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'crm_clientes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', lista: true, filtro: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'quantidade_obs', rotulo: 'Quantidade observada', tipo: 'inteiro', min: 0, max: 10000000, lista: true },
    { nome: 'ruptura', rotulo: 'Ruptura', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'preco_praticado', rotulo: 'Preço praticado (Kz)', tipo: 'moeda', min: 0 },
    { nome: 'concorrente', rotulo: 'Concorrente', tipo: 'texto', max: 120 },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'textoLongo', max: 500 },
    { nome: 'request_id', rotulo: 'Identificador do pedido', tipo: 'texto', max: 80, ajuda: 'Evita duplicar o mesmo registo ao reenviar.' },
    { nome: 'sku', rotulo: 'SKU', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'produto_nome', rotulo: 'Nome do produto', tipo: 'texto', somenteLeitura: true, max: 200, busca: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 200, busca: true },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'registado_por', rotulo: 'Registado por', tipo: 'texto', somenteLeitura: true, max: 80 },
  ],
  pendencias: [{ chave: 'rupturas', rotulo: 'Rupturas observadas', teste: (r) => r.ruptura === true || r.ruptura === 1 }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, usuario }) {
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      if (atual) {
        for (const k of CALCULADOS) delete valores[k];
        for (const k of FIXOS) if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'Este campo não muda depois de registado.';
        if (Object.keys(erros).length) return;
      }
      const { store } = servicos;
      const visita = final.visita_id ? store.obter('visitas', String(final.visita_id)) : null;
      if (!visita) erros.visita_id = 'Visita não encontrada.';
      else if (empresa && visita.empresa_id && visita.empresa_id !== empresa) erros.visita_id = 'A visita é de outra empresa.';
      const cliente = final.cliente_id ? store.obter('crm_clientes', String(final.cliente_id)) : null;
      if (!cliente) erros.cliente_id = 'Cliente não encontrado.';
      else if (empresa && cliente.empresa_id && cliente.empresa_id !== empresa) erros.cliente_id = 'O cliente é de outra empresa.';
      const produto = final.produto_id ? store.obter('produtos', String(final.produto_id)) : null;
      if (final.produto_id && !produto) erros.produto_id = 'Produto não encontrado.';
      else if (produto && empresa && produto.empresa_id && produto.empresa_id !== empresa) erros.produto_id = 'O produto é de outra empresa.';
      if (vazio(final.quantidade_obs) && !(final.ruptura === true || final.ruptura === 1)) erros.quantidade_obs = 'Indique a quantidade observada ou marque ruptura.';
      if (!atual && final.request_id && store.todos('kubuka_stock_observado').some((o) => o.empresa_id === empresa && o.request_id === final.request_id)) {
        erros.request_id = 'Este pedido já foi registado.';
      }
      if (Object.keys(erros).length) return;
      const set = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      set('sku', produto ? String(produto.sku ?? '') || null : null);
      set('produto_nome', produto ? String(produto.nome ?? '') || null : null);
      set('cliente_nome', cliente ? String(cliente.nome ?? '') || null : null);
      set('conta_contratante_id', cliente && cliente.conta_contratante_id ? String(cliente.conta_contratante_id) : null);
      if (!atual) set('registado_por', String(usuario.id));
    },
  },
});
