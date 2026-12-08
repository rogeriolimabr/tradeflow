import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { crmClientes } from './recursos/clientes.js';
import { crmCondicoes } from './recursos/condicoes.js';
import { crmOportunidades } from './recursos/oportunidades.js';
import { crmInteracoes } from './recursos/interacoes.js';
import { contasContratantes } from './recursos/contas-contratantes.ts';
import { crmAprovacoesProspeccao } from './recursos/aprovacoes-prospeccao.ts';
import { crmInfluencers, crmCampanhas, crmPublicacoes } from './recursos/marketing.ts';

const HISTORICO = ['ler', 'criar'];

/** CRM: o cliente único do ecossistema (QUERO e KubuKa usam estes clientes), condições, funil e histórico. */
export const crm = definirModulo({
  nome: 'crm',
  rotulo: 'CRM',
  recursos: [crmClientes, crmOportunidades, crmCondicoes, crmInteracoes, contasContratantes, crmInfluencers, crmCampanhas, crmPublicacoes, crmAprovacoesProspeccao],
  permissoes: {
    gestor: { contas_contratantes: SO_LEITURA, crm_clientes: ACOES_CRUD, crm_oportunidades: ACOES_CRUD, crm_condicoes_pagamento: ACOES_CRUD, crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['ler', 'criar', 'editar'] },
    supervisor: { crm_clientes: ['ler', 'criar', 'editar'], crm_oportunidades: ACOES_CRUD, crm_condicoes_pagamento: SO_LEITURA, crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['ler', 'criar', 'editar'] },
    promotor: { crm_clientes: ['ler', 'criar'], crm_oportunidades: ['ler', 'criar', 'editar'], crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['criar'] },
    cliente: { crm_clientes: SO_LEITURA, crm_oportunidades: SO_LEITURA, crm_interacoes: SO_LEITURA },
  },
});
