import { definirRecurso } from '../../../nucleo/definir.ts';
import { FUNCOES_CAMPO } from '../../organizacao/opcoes.js';
import { DIAS_SEMANA } from '../opcoes.js';
import { escopoDoColaborador } from '../regras.js';
import { FUNCOES_COM_ROTEIRO } from '../roteiros.ts';

/** Roteiro fixo: que loja cada promotor visita em cada dia da semana. */
export const roteiros = definirRecurso({
  nome: 'roteiros',
  rotulo: 'Roteiros',
  singular: 'Roteiro',
  icone: 'mapa',
  campoTitulo: 'dia_semana',
  ordemPadrao: 'colaborador_id',
  descricao: 'Loja de cada promotor em cada dia da semana. É daqui que sai a lista de visitas do dia no telemóvel.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CAMPO }, obrigatorio: true, lista: true, filtro: true },
    { nome: 'dia_semana', rotulo: 'Dia da semana', tipo: 'enum', opcoes: DIAS_SEMANA, obrigatorio: true, lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem no dia', tipo: 'inteiro', min: 1, max: 50, lista: true },
    { nome: 'vigente_desde', rotulo: 'Em vigor desde', tipo: 'data' },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  regras: {
    antesDeGravar({ servicos, usuario, atual, valores, final, erros }) {
      // Só cadastros ativos entram no roteiro (Base44: colaboradores ATIVO e lojas ATIVA).
      if (!atual || 'colaborador_id' in valores) {
        const c = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id ?? ''));
        if (c && c.status !== 'ATIVO') erros.colaborador_id = 'O colaborador está inativo.';
        else if (c && !FUNCOES_COM_ROTEIRO.includes(String(c.funcao))) erros.colaborador_id = 'Só repositor, promotor ou supervisor têm roteiro.';
      }
      if (!atual || 'loja_id' in valores) {
        const l = servicos.registros.obterNoEscopo(usuario, 'lojas', String(final.loja_id ?? ''));
        if (l && l.status !== 'ATIVA') erros.loja_id = 'A loja não está ativa.';
      }
    },
  },
  unicos: [['colaborador_id', 'loja_id', 'dia_semana']],
  escopo: escopoDoColaborador,
  opcaoAtiva: (r) => r.ativo !== false,
  distribuicoes: [{ titulo: 'Visitas planeadas por dia', campo: 'dia_semana', filtro: (r) => r.ativo !== false }],
  importacao: {
    chaves: ['colaborador_id', 'loja_id', 'dia_semana'],
    sinonimos: { colaborador_id: ['promotor', 'repositor', 'colaborador'], loja_id: ['loja', 'pdv'], dia_semana: ['dia', 'dia da semana'] },
  },
});
