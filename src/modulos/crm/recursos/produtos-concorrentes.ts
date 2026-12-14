import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';

/**
 * Produto concorrente (réplica de ProdutoConcorrente do Base44, MarketIntelligence): catálogo de referência de mercado,
 * nunca stock nem venda. Nome obrigatório; o EAN, se indicado, tem 8 a 14 dígitos e não se repete na empresa (nem entre
 * produtos arquivados); a empresa vem do servidor.
 */
export const crmProdutosConcorrentes = definirRecurso({
  nome: 'crm_produtos_concorrentes',
  rotulo: 'Produtos concorrentes',
  singular: 'Produto concorrente',
  icone: 'etiqueta',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Catálogo de produtos da concorrência usado na inteligência de mercado. É referência, não stock.',
  campos: [
    { nome: 'nome', rotulo: 'Nome do produto', tipo: 'texto', obrigatorio: true, max: 160, lista: true, busca: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 80, lista: true, busca: true, filtro: true },
    { nome: 'fabricante', rotulo: 'Fabricante', tipo: 'texto', max: 160 },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 80, lista: true, filtro: true },
    { nome: 'subcategoria', rotulo: 'Subcategoria', tipo: 'texto', max: 80 },
    { nome: 'ean', rotulo: 'EAN / código de barras', tipo: 'texto', max: 20, lista: true, busca: true },
    { nome: 'sku', rotulo: 'SKU', tipo: 'texto', max: 60 },
    { nome: 'embalagem', rotulo: 'Embalagem', tipo: 'texto', max: 60 },
    { nome: 'peso_volume', rotulo: 'Peso / volume', tipo: 'texto', max: 60 },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'textoLongo', max: 1000 },
  ],
  distribuicoes: [{ titulo: 'Produtos por categoria', campo: 'categoria' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      if (!vazio(final.ean)) {
        const ean = String(final.ean).replace(/\s+/g, '');
        if (!/^\d{8,14}$/.test(ean)) { erros.ean = 'O EAN tem de ter entre 8 e 14 dígitos.'; return; }
        valores.ean = ean; final.ean = ean;
        const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
        const repetido = servicos.store.todos('crm_produtos_concorrentes').some((r) => r.empresa_id === empresa && r.ean === ean && r.id !== atual?.id);
        if (repetido) erros.ean = 'Já existe um produto concorrente com este EAN.';
      }
    },
  },
});
