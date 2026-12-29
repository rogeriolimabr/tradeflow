import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { crmClientes } from './recursos/clientes.js';
import { crmCondicoes } from './recursos/condicoes.js';
import { crmOportunidades } from './recursos/oportunidades.js';
import { crmInteracoes } from './recursos/interacoes.js';
import { contasContratantes } from './recursos/contas-contratantes.ts';
import { crmAprovacoesProspeccao } from './recursos/aprovacoes-prospeccao.ts';
import { crmTarefasProspeccao, crmClassificacoesVisita } from './recursos/tarefas-prospeccao.ts';
import { crmRotas } from './recursos/rotas.ts';
import { crmLevantamentosCliente } from './recursos/levantamentos-cliente.ts';
import { crmProdutosConcorrentes } from './recursos/produtos-concorrentes.ts';
import { crmInteligenciaConcorrente } from './recursos/inteligencia-concorrente.ts';
import { crmLogAuditoria, crmOperacoesControlo } from './recursos/auditoria.ts';
import { crmInfluencers, crmCampanhas, crmPublicacoes } from './recursos/marketing.ts';

const HISTORICO = ['ler', 'criar'];

/** CRM: o cliente único do ecossistema (QUERO e KubuKa usam estes clientes), condições, funil e histórico. */
export const crm = definirModulo({
  nome: 'crm',
  rotulo: 'CRM',
  icone: 'grupo',
  descricao: 'Clientes, carteira, prospeção e oportunidades.',
  cor: 'azul',
  recursos: [crmClientes, crmOportunidades, crmCondicoes, crmInteracoes, contasContratantes, crmInfluencers, crmCampanhas, crmPublicacoes, crmAprovacoesProspeccao, crmTarefasProspeccao, crmClassificacoesVisita, crmRotas, crmLevantamentosCliente, crmProdutosConcorrentes, crmInteligenciaConcorrente, crmLogAuditoria, crmOperacoesControlo],
  permissoes: {
    gestor: { crm_log_auditoria: SO_LEITURA, crm_operacoes_controlo: SO_LEITURA, contas_contratantes: SO_LEITURA, crm_clientes: ACOES_CRUD, crm_oportunidades: ACOES_CRUD, crm_condicoes_pagamento: ACOES_CRUD, crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['ler', 'criar', 'editar'], crm_tarefas_prospeccao: ['ler', 'criar', 'editar', 'ver_todos'], crm_classificacoes_visita: ['ler', 'criar', 'editar'], crm_rotas: ['ler', 'criar', 'editar', 'ver_todos'], crm_levantamentos_cliente: ['ler', 'criar', 'ver_todos'], crm_produtos_concorrentes: ACOES_CRUD, crm_inteligencia_concorrente: ['ler', 'criar', 'editar', 'ver_todos'] },
    supervisor: { crm_clientes: ['ler', 'criar', 'editar'], crm_oportunidades: ACOES_CRUD, crm_condicoes_pagamento: SO_LEITURA, crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['ler', 'criar', 'editar'], crm_tarefas_prospeccao: ['ler', 'criar', 'editar', 'ver_todos'], crm_classificacoes_visita: ['ler', 'criar', 'editar'], crm_rotas: ['ler', 'criar', 'editar', 'ver_todos'], crm_levantamentos_cliente: ['ler', 'criar', 'ver_todos'], crm_produtos_concorrentes: ['ler', 'criar', 'editar'], crm_inteligencia_concorrente: ['ler', 'criar', 'editar', 'ver_todos'] },
    promotor: { crm_clientes: ['ler', 'criar'], crm_oportunidades: ['ler', 'criar', 'editar'], crm_interacoes: HISTORICO, crm_aprovacoes_prospeccao: ['criar'], crm_tarefas_prospeccao: ['ler', 'criar', 'editar'], crm_classificacoes_visita: ['ler', 'criar', 'editar'], crm_rotas: ['ler', 'criar', 'editar'], crm_levantamentos_cliente: ['ler', 'criar'], crm_produtos_concorrentes: ['ler', 'criar'], crm_inteligencia_concorrente: ['ler', 'criar'] },
    cliente: { crm_clientes: SO_LEITURA, crm_oportunidades: SO_LEITURA, crm_interacoes: SO_LEITURA },
  },
});
