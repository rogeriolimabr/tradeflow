import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio, chaveBusca } from '../../../nucleo/texto.ts';
import { FUNCOES_CHEFIA } from '../opcoes.js';

/** Grupo de campo liderado por um supervisor. */
export const equipes = definirRecurso({
  nome: 'equipes',
  rotulo: 'Equipes',
  singular: 'Equipe',
  icone: 'grupo',
  campoTitulo: 'nome',
  descricao: 'Grupos de campo liderados por um supervisor.',
  campos: [
    { nome: 'nome', rotulo: 'Nome da equipe', tipo: 'texto', obrigatorio: true, max: 80, lista: true, busca: true },
    { nome: 'supervisor_id', rotulo: 'Supervisor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA }, lista: true, filtro: true },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 40, lista: true },
    { nome: 'meta_visitas_mes', rotulo: 'Meta de visitas / mês', tipo: 'inteiro', min: 0, max: 100000, padrao: 200, lista: true },
    { nome: 'cor', rotulo: 'Cor', tipo: 'cor', padrao: '#3B82F6' },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  unicos: [['nome']],
  opcaoAtiva: (r) => r.ativo !== false,
  pendencias: [{ chave: 'sem_supervisor', rotulo: 'Sem supervisor', teste: (r) => vazio(r.supervisor_id) }],
  duplicados: [{ motivo: 'Mesmo nome', chave: (r) => chaveBusca(r.nome) }],
  importacao: { chaves: ['nome'], sinonimos: { nome: ['equipa', 'equipe'] } },
});
