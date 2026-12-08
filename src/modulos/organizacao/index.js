import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { empresas } from './recursos/empresas.js';
import { equipes } from './recursos/equipes.js';
import { colaboradores } from './recursos/colaboradores.js';
import { cobrancasPendencias } from './recursos/cobrancas-pendencias.ts';
import { metasMensais } from './recursos/metas-mensais.ts';
import { contratos, contratoItens } from './recursos/contratos.ts';
import { fichasCadastro } from './recursos/fichas-cadastro.ts';
import { atasMelhorias, ataPerguntas, ataAssinaturas } from './recursos/atas-melhorias.ts';

/** Organização: quem é o cliente e quem trabalha para ele. */
export const organizacao = definirModulo({
  nome: 'organizacao',
  rotulo: 'Organização',
  recursos: [empresas, equipes, colaboradores, cobrancasPendencias, metasMensais, contratos, contratoItens, atasMelhorias, ataPerguntas, ataAssinaturas, fichasCadastro],
  permissoes: {
    gestor: { empresas: ['ler', 'editar'], equipes: ACOES_CRUD, colaboradores: ACOES_CRUD, cobrancas_pendencias: ACOES_CRUD, metas_mensais: ACOES_CRUD, atas_melhorias: SO_LEITURA, ata_assinaturas: ACOES_CRUD, fichas_cadastro: ACOES_CRUD },
    supervisor: { empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: ['ler', 'editar'], cobrancas_pendencias: ['ler', 'criar', 'editar'], atas_melhorias: SO_LEITURA, ata_assinaturas: ['ler', 'criar', 'editar'], fichas_cadastro: ['ler', 'criar', 'editar'] },
    promotor: { empresas: SO_LEITURA, equipes: SO_LEITURA, cobrancas_pendencias: ['ler', 'editar'], atas_melhorias: SO_LEITURA, ata_assinaturas: ['ler', 'criar', 'editar'], fichas_cadastro: ['ler', 'criar', 'editar'] },
    cliente: { empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: SO_LEITURA },
  },
});
