import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { lojas } from './recursos/lojas.js';

/** PDV: os pontos de venda onde a operação acontece. */
export const pdv = definirModulo({
  nome: 'pdv',
  rotulo: 'Pontos de venda',
  icone: 'loja',
  descricao: 'Os pontos de venda onde a operação acontece.',
  cor: 'laranja',
  recursos: [lojas],
  permissoes: {
    gestor: { lojas: ACOES_CRUD },
    supervisor: { lojas: ['ler', 'editar'] },
    promotor: { lojas: SO_LEITURA },
    cliente: { lojas: SO_LEITURA },
  },
});
