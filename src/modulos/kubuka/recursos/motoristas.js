import { definirRecurso } from '../../../nucleo/definir.ts';
import { DISPONIBILIDADE } from '../opcoes.js';

/** O motorista É um colaborador (Organização): aqui só os dados de condução — nada de pessoa duplicada. */
export const kubukaMotoristas = definirRecurso({
  nome: 'kubuka_motoristas',
  rotulo: 'Motoristas',
  singular: 'Motorista',
  icone: 'pessoa',
  campoTitulo: 'colaborador_id',
  descricao: 'Carta e disponibilidade de cada motorista (a pessoa está em Colaboradores, função Motorista).',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: ['MOTORISTA'] }, obrigatorio: true, lista: true },
    { nome: 'carteira_categoria', rotulo: 'Categoria da carta', tipo: 'texto', max: 10, lista: true },
    { nome: 'carteira_validade', rotulo: 'Validade da carta', tipo: 'data', lista: true },
    { nome: 'disponibilidade', rotulo: 'Disponibilidade', tipo: 'enum', opcoes: DISPONIBILIDADE, padrao: 'DISPONIVEL', lista: true, filtro: true },
  ],
  unicos: [['colaborador_id']],
  opcaoAtiva: (r) => !['SUSPENSO', 'AFASTADO'].includes(r.disponibilidade),
  pendencias: [{ chave: 'carta_vencida', rotulo: 'Carta vencida', teste: (r) => !!r.carteira_validade && r.carteira_validade < new Date().toISOString().slice(0, 10) }],
});
