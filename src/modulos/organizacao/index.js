import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { empresas } from './recursos/empresas.js';
import { equipes } from './recursos/equipes.js';
import { colaboradores } from './recursos/colaboradores.js';

/** Organização: quem é o cliente e quem trabalha para ele. */
export const organizacao = definirModulo({
  nome: 'organizacao',
  rotulo: 'Organização',
  recursos: [empresas, equipes, colaboradores],
  permissoes: {
    gestor: { empresas: ['ler', 'editar'], equipes: ACOES_CRUD, colaboradores: ACOES_CRUD },
    supervisor: { empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: ['ler', 'editar'] },
    promotor: { empresas: SO_LEITURA, equipes: SO_LEITURA },
    cliente: { empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: SO_LEITURA },
  },
});
