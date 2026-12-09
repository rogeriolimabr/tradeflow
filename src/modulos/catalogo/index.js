import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { marcas } from './recursos/marcas.js';
import { produtos } from './recursos/produtos.js';

/** Catálogo: marcas e produtos de cada empresa. */
export const catalogo = definirModulo({
  nome: 'catalogo',
  rotulo: 'Catálogo',
  icone: 'etiqueta',
  descricao: 'Produtos, marcas e categorias.',
  cor: 'roxo',
  recursos: [marcas, produtos],
  permissoes: {
    gestor: { marcas: ACOES_CRUD, produtos: ACOES_CRUD },
    supervisor: { marcas: SO_LEITURA, produtos: ['ler', 'criar'] },
    promotor: { marcas: SO_LEITURA, produtos: ['ler', 'criar'] },
    cliente: { marcas: SO_LEITURA, produtos: SO_LEITURA },
  },
});
