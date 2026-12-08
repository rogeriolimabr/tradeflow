import { definirRecurso } from '../../../nucleo/definir.ts';
import { custoPrevistoMembro } from '../acoes.ts';

/**
 * Equipa da ação (réplica de TabEquipa.jsx / Acao.equipa): colaborador, função (livre, omissão PROMOTOR), período,
 * custo/dia (Kz inteiro) e zona. O custo total previsto é sempre calculado aqui (custo/dia × dias, mínimo 1 dia).
 */
export const equipaAcao = definirRecurso({
  nome: 'equipa_acao',
  rotulo: 'Equipa da ação',
  singular: 'Membro da ação',
  icone: 'equipa',
  campoTitulo: 'colaborador_id',
  ordemPadrao: 'data_inicio',
  descricao: 'Colaboradores alocados a cada ação, com período e custo previsto.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, lista: true, filtro: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'texto', max: 60, padrao: 'PROMOTOR', lista: true },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data' },
    { nome: 'custo_dia', rotulo: 'Custo por dia (Kz)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'zona', rotulo: 'Zona', tipo: 'texto', max: 120 },
    { nome: 'custo_total_previsto', rotulo: 'Custo total previsto (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true, somenteLeitura: true, ajuda: 'Calculado: custo/dia × dias.' },
  ],
  validar: (r) => {
    const erros: Record<string, string> = {};
    const ini = String(r.data_inicio ?? ''); const fim = String(r.data_fim ?? '');
    if (ini && fim && fim < ini) erros.data_fim = 'A data de fim não pode ser anterior à de início.';
    return erros;
  },
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      if (atual && 'acao_id' in valores && valores.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { if (!erros.acao_id) erros.acao_id = 'Ação inexistente.'; return; }
      const custo = custoPrevistoMembro(Number(final.custo_dia ?? 0), String(final.data_inicio ?? ''), String(final.data_fim ?? ''));
      valores.custo_total_previsto = custo; final.custo_total_previsto = custo;
    },
  },
});
