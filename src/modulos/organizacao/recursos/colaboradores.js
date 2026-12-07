import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio, chaveBusca, nomePareceLogin } from '../../../nucleo/texto.ts';
import { FUNCOES, FUNCOES_CHEFIA, FUNCOES_CAMPO, ATIVO_INATIVO } from '../opcoes.js';

const ativoDeCampo = (r) => r.status === 'ATIVO' && FUNCOES_CAMPO.includes(r.funcao);

/** Toda a equipa num só cadastro (substitui Colaborador, Supervisor, Repositor e Promotora do Base44). */
export const colaboradores = definirRecurso({
  nome: 'colaboradores',
  rotulo: 'Colaboradores',
  singular: 'Colaborador',
  icone: 'pessoa',
  campoTitulo: 'nome',
  descricao: 'Toda a equipa num só cadastro: promotores, repositores, supervisores e gestores.',
  campos: [
    { nome: 'nome', rotulo: 'Nome completo', tipo: 'texto', obrigatorio: true, max: 100, lista: true, busca: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'enum', opcoes: FUNCOES, obrigatorio: true, padrao: 'PROMOTOR', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: ATIVO_INATIVO, padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'telefone', lista: true, busca: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email', busca: true },
    { nome: 'equipe_id', rotulo: 'Equipe', tipo: 'ref', ref: 'equipes', lista: true, filtro: true, secao: 'Hierarquia' },
    { nome: 'supervisor_id', rotulo: 'Supervisor direto', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA }, filtro: true, secao: 'Hierarquia' },
    { nome: 'origem', rotulo: 'Contratado por', tipo: 'enum', opcoes: [op('CLIENTE', 'Cliente', 'azul'), op('WFCR', 'WFCR', 'amarelo')], padrao: 'CLIENTE', secao: 'Contrato' },
    { nome: 'data_inicio', rotulo: 'Data de início', tipo: 'data', secao: 'Contrato' },
    { nome: 'dias_trabalho_semana', rotulo: 'Dias de trabalho / semana', tipo: 'inteiro', min: 1, max: 7, padrao: 6, secao: 'Contrato' },
    { nome: 'sem_smartphone', rotulo: 'Não tem smartphone', tipo: 'booleano', padrao: false, secao: 'Contrato' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  unicos: [['email'], ['telefone']],
  opcaoAtiva: (r) => r.status === 'ATIVO',
  pendencias: [
    { chave: 'sem_contacto', rotulo: 'Sem telefone nem e-mail', teste: (r) => r.status === 'ATIVO' && vazio(r.telefone) && vazio(r.email) },
    { chave: 'nome_incompleto', rotulo: 'Nome incompleto ou login no lugar do nome', teste: (r) => nomePareceLogin(r.nome) },
    { chave: 'campo_sem_supervisor', rotulo: 'Campo sem supervisor', teste: (r) => ativoDeCampo(r) && vazio(r.supervisor_id) },
    { chave: 'campo_sem_equipe', rotulo: 'Campo sem equipe', teste: (r) => ativoDeCampo(r) && vazio(r.equipe_id) },
  ],
  duplicados: [{ motivo: 'Mesmo nome', chave: (r) => chaveBusca(r.nome) }],
  distribuicoes: [{ titulo: 'Equipa ativa por função', campo: 'funcao', filtro: (r) => r.status === 'ATIVO' }],
  importacao: {
    chaves: ['email', 'telefone', 'nome'],
    sinonimos: { nome: ['nome completo'], telefone: ['telemovel', 'celular', 'whatsapp'], equipe_id: ['equipe', 'equipa'], supervisor_id: ['supervisor'] },
  },
  regras: {
    antesDeGravar({ atual, final, erros }) {
      if (atual && final.supervisor_id === atual.id) erros.supervisor_id = 'Um colaborador não pode ser o próprio supervisor.';
    },
  },
});
