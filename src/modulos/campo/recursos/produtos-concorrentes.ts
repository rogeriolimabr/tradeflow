import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { acharDuplicado } from '../concorrencia.ts';

/**
 * Produto da concorrência (réplica de ProdutoConcorrente / cadastrarProdutoConcorrente do Base44): nome obrigatório;
 * ao criar recusa duplicado (EAN, nome+marca+embalagem ou nome semelhante) a menos que `forcar_novo`.
 */
export const produtosConcorrentes = definirRecurso({
  nome: 'produtos_concorrentes',
  rotulo: 'Produtos da concorrência',
  singular: 'Produto da concorrência',
  icone: 'etiqueta',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Produtos concorrentes cujo preço se acompanha nas lojas. Não repete o mesmo produto.',
  campos: [
    { nome: 'nome', rotulo: 'Nome do produto', tipo: 'texto', obrigatorio: true, max: 160, lista: true, busca: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 80, lista: true, filtro: true, busca: true },
    { nome: 'fabricante', rotulo: 'Fabricante', tipo: 'texto', max: 80 },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 80, filtro: true },
    { nome: 'subcategoria', rotulo: 'Subcategoria', tipo: 'texto', max: 80, filtro: true },
    { nome: 'ean', rotulo: 'EAN / código de barras', tipo: 'texto', max: 32 },
    { nome: 'sku', rotulo: 'SKU', tipo: 'texto', max: 40 },
    { nome: 'embalagem', rotulo: 'Embalagem', tipo: 'texto', max: 60 },
    { nome: 'peso_volume', rotulo: 'Peso / volume', tipo: 'texto', max: 40, lista: true },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 1000 },
    { nome: 'forcar_novo', rotulo: 'Criar mesmo que pareça repetido', tipo: 'booleano', oculto: true },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { atual, final, erros, servicos, usuario } = ctx;
      if (vazio(final.nome)) return;
      const outros = servicos.store.todos('produtos_concorrentes')
        .filter((p) => !p.arquivado && p.id !== atual?.id && (!usuario.empresa_id || p.empresa_id === usuario.empresa_id));
      if (atual) {
        // Só o EAN e o conjunto nome+marca+embalagem repetem de verdade ao corrigir; «semelhante» só trava a criação.
        const d = acharDuplicado(outros, { nome: String(final.nome), marca: final.marca as string | null, ean: final.ean as string | null, embalagem: final.embalagem as string | null });
        if (d && !d.semelhante) erros.nome = `Já existe este produto da concorrência: ${String(d.produto.nome)}.`;
        return;
      }
      if (final.forcar_novo === true) return;
      const d = acharDuplicado(outros, { nome: String(final.nome), marca: final.marca as string | null, ean: final.ean as string | null, embalagem: final.embalagem as string | null });
      if (d) erros.nome = d.semelhante
        ? `Já existe um produto parecido: ${String(d.produto.nome)}. Confirme que é outro para criar mesmo assim.`
        : `Já existe este produto da concorrência: ${String(d.produto.nome)}.`;
    },
  },
});
